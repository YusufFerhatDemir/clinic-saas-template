// Shared GitHub API utilities for webhook Edge Functions
// Used by sentry-webhook, stripe-webhook, resend-webhook, twilio-webhook, daily-webhook

// {{GITHUB_OWNER}} and {{GITHUB_REPO}} — replace with your GitHub organization/user and repository name
export const GITHUB_OWNER = "{{GITHUB_OWNER}}";
export const GITHUB_REPO = "{{GITHUB_REPO}}";
export const GITHUB_PROJECT_NAME = "{{GITHUB_PROJECT_NAME}}";

const GITHUB_API = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;
const GITHUB_GRAPHQL = "https://api.github.com/graphql";
const USER_AGENT = "{{APP_SLUG}}-Webhook";

export interface CreateIssueParams {
  pat: string;
  title: string;
  body: string;
  labels: string[];
}

export interface CreateIssueResult {
  number: number;
  url: string;
  nodeId: string;
}

/**
 * Create a GitHub issue via REST API
 */
export async function createGitHubIssue(
  params: CreateIssueParams,
): Promise<CreateIssueResult | null> {
  try {
    const response = await fetch(`${GITHUB_API}/issues`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.pat}`,
        Accept: "application/vnd.github.v3+json",
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        title: params.title,
        body: params.body,
        labels: params.labels,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        "Failed to create GitHub issue:",
        response.status,
        errorText,
      );
      return null;
    }

    const data = await response.json();
    console.log(`Created GitHub issue #${data.number}`);

    return {
      number: data.number,
      url: data.html_url,
      nodeId: data.node_id,
    };
  } catch (error) {
    console.error("Error creating GitHub issue:", error);
    return null;
  }
}

/**
 * Add issue to GitHub Project board via GraphQL
 */
export async function addToGitHubProject(
  pat: string,
  issueNodeId: string,
): Promise<string | null> {
  try {
    const projectQuery = `
      query($owner: String!, $repo: String!) {
        repository(owner: $owner, name: $repo) {
          projectsV2(first: 10) {
            nodes {
              id
              title
            }
          }
        }
      }
    `;

    const projectResponse = await fetch(GITHUB_GRAPHQL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        query: projectQuery,
        variables: { owner: GITHUB_OWNER, repo: GITHUB_REPO },
      }),
    });

    const projectData = await projectResponse.json();
    const project = projectData.data?.repository?.projectsV2?.nodes?.find(
      (p: { title: string }) => p.title === GITHUB_PROJECT_NAME,
    );

    if (!project) {
      console.warn(`Project "${GITHUB_PROJECT_NAME}" not found`);
      return null;
    }

    const addMutation = `
      mutation($projectId: ID!, $contentId: ID!) {
        addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) {
          item {
            id
          }
        }
      }
    `;

    const addResponse = await fetch(GITHUB_GRAPHQL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        query: addMutation,
        variables: {
          projectId: project.id,
          contentId: issueNodeId,
        },
      }),
    });

    const addData = await addResponse.json();
    const itemId = addData.data?.addProjectV2ItemById?.item?.id;

    if (itemId) {
      console.log(`Added issue to project, item ID: ${itemId}`);
      return itemId;
    } else {
      console.warn("Failed to add to project:", addData.errors);
      return null;
    }
  } catch (error) {
    console.error("Error adding to GitHub project:", error);
    return null;
  }
}

/**
 * Close a GitHub issue with optional comment
 */
export async function closeGitHubIssue(
  pat: string,
  issueNumber: number,
  comment?: string,
): Promise<boolean> {
  try {
    const response = await fetch(`${GITHUB_API}/issues/${issueNumber}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: "application/vnd.github.v3+json",
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        state: "closed",
        state_reason: "completed",
      }),
    });

    if (!response.ok) {
      console.error("Failed to close GitHub issue:", response.status);
      return false;
    }

    if (comment) {
      await addIssueComment(pat, issueNumber, comment);
    }

    console.log(`Closed GitHub issue #${issueNumber}`);
    return true;
  } catch (error) {
    console.error("Error closing GitHub issue:", error);
    return false;
  }
}

/**
 * Add a comment to a GitHub issue
 */
export async function addIssueComment(
  pat: string,
  issueNumber: number,
  body: string,
): Promise<boolean> {
  try {
    const response = await fetch(
      `${GITHUB_API}/issues/${issueNumber}/comments`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${pat}`,
          Accept: "application/vnd.github.v3+json",
          "Content-Type": "application/json",
          "User-Agent": USER_AGENT,
        },
        body: JSON.stringify({ body }),
      },
    );

    if (!response.ok) {
      console.error("Failed to add issue comment:", response.status);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error adding issue comment:", error);
    return false;
  }
}

/**
 * Format a service issue title
 * e.g. "[Stripe dp_3Q4r] Payment dispute"
 */
export function formatServiceIssueTitle(
  source: string,
  shortId: string,
  summary: string,
): string {
  const capitalizedSource = source.charAt(0).toUpperCase() + source.slice(1);
  return `[${capitalizedSource} ${shortId}] ${summary.slice(0, 100)}`;
}

/**
 * Build a markdown body for a service issue
 */
export function buildServiceIssueBody(
  sections: { label: string; value: string }[],
  links: { label: string; url: string }[],
  source: string,
): string {
  const capitalizedSource = source.charAt(0).toUpperCase() + source.slice(1);

  let body = `## Event from ${capitalizedSource}\n\n### Details\n`;

  for (const section of sections) {
    body += `- **${section.label}:** ${section.value}\n`;
  }

  if (links.length > 0) {
    body += "\n### Links\n";
    for (const link of links) {
      body += `- [${link.label}](${link.url})\n`;
    }
  }

  body += `\n---\n*Auto-created from ${capitalizedSource} webhook*`;

  return body;
}
