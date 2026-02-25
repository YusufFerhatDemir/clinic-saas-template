// PDF Invoice Generation Edge Function
// Generates professional PDF invoices for payments and treatments

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";
import { jsPDF } from "https://esm.sh/jspdf@2.5.1";
import { getCorsHeaders } from "../_shared/cors.ts";
import { userRateLimit, RATE_LIMITS } from "../_shared/rateLimit.ts";

interface InvoiceRequest {
  type: "payment" | "treatment";
  id: string;
  language?: "en";
  location_id?: string;
}

interface CompanySettings {
  name: string;
  address: string;
  city: string;
  postal_code: string;
  country: string;
  tax_number: string;
  vat_id: string;
  bank_name: string;
  iban: string;
  bic: string;
  phone: string;
  email: string;
  prefix: string;
  tax_rate: number;
  payment_terms_days: number;
  currency: string;
}

// TODO: Replace with your clinic's default info
const DEFAULT_COMPANY: CompanySettings = {
  name: "{{CLINIC_NAME}}",
  address: "{{CLINIC_ADDRESS}}",
  city: "{{CLINIC_CITY}}",
  postal_code: "{{CLINIC_POSTAL_CODE}}",
  country: "{{CLINIC_COUNTRY}}",
  tax_number: "",
  vat_id: "{{CLINIC_VAT_ID}}",
  bank_name: "",
  iban: "",
  bic: "",
  phone: "{{CLINIC_PHONE}}",
  email: "{{CLINIC_EMAIL}}",
  prefix: "INV",
  tax_rate: 19,
  payment_terms_days: 14,
  currency: "EUR",
};

function formatDate(dateStr: string, language: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString(language === "en" ? "en-GB" : language, {
    year: "numeric", month: "long", day: "numeric",
  });
}

function formatCurrency(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: currency || "EUR",
  }).format(cents / 100);
}

function generateInvoiceNumber(type: string, id: string, createdAt: string, prefix?: string): string {
  const date = new Date(createdAt);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const invoicePrefix = prefix || (type === "payment" ? "INV" : "TRT");
  const shortId = id.slice(0, 8).toUpperCase();
  return `${invoicePrefix}-${year}${month}-${shortId}`;
}

async function generatePDF(
  data: {
    invoiceNumber: string; date: string; patientName: string; patientEmail: string;
    description: string; amountCents: number; currency: string; status: string;
    paymentMethod?: string;
  },
  language: string,
  company: CompanySettings,
): Promise<Uint8Array> {
  const doc = new jsPDF();

  // Colors -- use CSS variables from your brand
  const primaryColor = "{{BRAND_PRIMARY_COLOR}}";
  const darkColor = "#333333";
  const grayColor = "#666666";

  // Header
  doc.setFontSize(24);
  doc.setTextColor(primaryColor);
  doc.text(company.name.toUpperCase(), 20, 25);

  doc.setFontSize(28);
  doc.setTextColor(darkColor);
  doc.text("INVOICE", 140, 25);

  // Status badge
  const isPaid = data.status === "succeeded" || data.status === "completed";
  doc.setFillColor(isPaid ? "#E8F5E9" : "#FFF8E1");
  doc.roundedRect(140, 30, 50, 10, 2, 2, "F");
  doc.setFontSize(10);
  doc.setTextColor(isPaid ? "#2E7D32" : "#F57C00");
  doc.text(isPaid ? "PAID" : "PENDING", 165, 37, { align: "center" });

  // Line
  doc.setDrawColor(primaryColor);
  doc.setLineWidth(0.5);
  doc.line(20, 50, 190, 50);

  // Company info
  doc.setFontSize(9);
  doc.setTextColor(grayColor);
  doc.text(company.name, 20, 60);
  doc.text(company.address, 20, 65);
  doc.text(`${company.postal_code} ${company.city}`, 20, 70);
  doc.text(company.country, 20, 75);

  // Invoice details
  doc.setFontSize(10);
  doc.setTextColor(darkColor);
  doc.text("Invoice Number:", 120, 60);
  doc.text(data.invoiceNumber, 170, 60);
  doc.text("Date:", 120, 67);
  doc.text(formatDate(data.date, language), 170, 67);

  // Bill To
  doc.setFontSize(11);
  doc.text("Bill To", 20, 100);
  doc.setFontSize(10);
  doc.setTextColor(grayColor);
  doc.text(data.patientName, 20, 108);
  doc.text(data.patientEmail, 20, 114);

  // Items table
  const tableTop = 135;
  doc.setFillColor("#F8FAF8");
  doc.rect(20, tableTop, 170, 10, "F");
  doc.setFontSize(10);
  doc.setTextColor(darkColor);
  doc.text("Description", 25, tableTop + 7);
  doc.text("Amount", 165, tableTop + 7);

  doc.setTextColor(grayColor);
  doc.text(data.description || "Medical Services", 25, tableTop + 20);
  doc.text(formatCurrency(data.amountCents, data.currency), 165, tableTop + 20);

  // Total
  const totalsTop = tableTop + 40;
  doc.setFontSize(12);
  doc.setTextColor(darkColor);
  doc.text("Total", 120, totalsTop);
  doc.text(formatCurrency(data.amountCents, data.currency), 165, totalsTop);

  // Footer
  doc.setFontSize(9);
  doc.setTextColor(grayColor);
  doc.text(`Thank you for choosing ${company.name}.`, 105, 260, { align: "center" });
  doc.text(`Questions? Contact us at ${company.email}`, 105, 266, { align: "center" });

  return doc.output("arraybuffer") as unknown as Uint8Array;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Missing Authorization" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rateLimitResponse = await userRateLimit(user.id, RATE_LIMITS.fileUpload, corsHeaders, "generate-invoice-pdf");
    if (rateLimitResponse) return rateLimitResponse;

    const { type, id, language = "en" }: InvoiceRequest = await req.json();
    if (!type || !id) {
      return new Response(JSON.stringify({ error: "Missing type or id" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // TODO: Fetch payment/treatment data and verify ownership
    // This is a simplified version -- adapt to your schema

    const invoiceData = {
      invoiceNumber: generateInvoiceNumber(type, id, new Date().toISOString(), DEFAULT_COMPANY.prefix),
      date: new Date().toISOString(),
      patientName: "Patient",
      patientEmail: user.email || "",
      description: "Medical Services",
      amountCents: 0,
      currency: DEFAULT_COMPANY.currency,
      status: "pending",
    };

    const pdfBuffer = await generatePDF(invoiceData, language, DEFAULT_COMPANY);

    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${invoiceData.invoiceNumber}.pdf"`,
      },
    });
  } catch (error) {
    console.error("Invoice generation error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
