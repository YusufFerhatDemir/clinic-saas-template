/**
 * Idle Timeout Warning Dialog
 *
 * Shows a modal with countdown timer when user is about to be signed out.
 * Uses shadcn/ui AlertDialog for accessible modal pattern.
 *
 * Usage in SharedLayout:
 *   <IdleTimeoutDialog
 *     open={showWarning}
 *     remainingSeconds={remainingSeconds}
 *     onStayLoggedIn={dismissWarning}
 *     onLogout={() => signOut()}
 *   />
 */

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

interface IdleTimeoutDialogProps {
  open: boolean;
  remainingSeconds: number;
  onStayLoggedIn: () => void;
  onLogout: () => void;
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(Math.max(0, totalSeconds) / 60);
  const seconds = Math.max(0, totalSeconds) % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function IdleTimeoutDialog({
  open,
  remainingSeconds,
  onStayLoggedIn,
  onLogout,
}: IdleTimeoutDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            Session Timeout Warning
          </AlertDialogTitle>
          <AlertDialogDescription>
            Your session will expire in {formatTime(remainingSeconds)} due to
            inactivity. Would you like to stay signed in?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex justify-center">
          <span className="text-3xl font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {formatTime(remainingSeconds)}
          </span>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onLogout}>Log out now</AlertDialogCancel>
          <AlertDialogAction onClick={onStayLoggedIn}>
            Stay signed in
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
