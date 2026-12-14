"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { updateAccount, type Change } from "./actions";

type Props = {
  userId: string;
  fullName: string;
  isActive: boolean;
  isCurrentUser: boolean;
};

export function UserStatusButton({
  userId,
  fullName,
  isActive,
  isCurrentUser,
}: Props) {
  if (isCurrentUser) return <span className="text-sm text-muted-foreground">Your account</span>;
  return (
    <ConfirmChange userId={userId} name={fullName}
      change={{ kind: "account", value: !isActive }}
      label={isActive ? "Deactivate" : "Activate"}
      description={isActive
        ? `${fullName} will lose access to protected features. You can reactivate this account later.`
        : `${fullName} will be allowed to sign in again.`} />
  );
}

export function ConfirmChange({ userId, name, change, label, description }: {
  userId: string;
  name: string;
  change: Change;
  label: string;
  description: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [success, setSuccess] = useState(false);
  const reasons = change.kind === "account" && !change.value
    ? ["Policy violation", "Security review", "User request"]
    : change.kind === "product" ? ["Listing issue", "Inventory correction", "Policy violation"] : [];
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    setError("");

    startTransition(async () => {
      try {
        const result = await updateAccount(userId, change, reasons.length ? reason : undefined);

        if (!result.ok) {
          setError(result.message);
          return;
        }

        setOpen(false);
        setSuccess(true);
      } catch {
        setError(
          "Unable to confirm the update. Refresh to check the account status.",
        );
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className={
          !change.value
            ? "text-red-700 dark:text-red-300"
            : "text-emerald-700 dark:text-emerald-300"
        }
        aria-label={`${label} ${name}`}
        onClick={() => {
          setError("");
          setSuccess(false);
          setReason("");
          setOpen(true);
        }}
      >
        {label}
      </Button>

      {success && <span role="status" className="text-xs text-emerald-700 dark:text-emerald-300">Saved</span>}
      <AlertDialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!pending) {
            setOpen(nextOpen);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {label}?
            </AlertDialogTitle>

            <AlertDialogDescription>
              {description}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {reasons.length > 0 && (
            <label className="grid gap-2 text-sm">Reason
              <select required value={reason} onChange={e => setReason(e.target.value)}
                className="rounded-lg border bg-background p-2">
                <option value="">Select a reason</option>
                {reasons.map(item => <option key={item}>{item}</option>)}
              </select>
            </label>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>
              Cancel
            </AlertDialogCancel>

            <Button
              type="button"
              variant={!change.value ? "destructive" : "default"}
              disabled={pending || (reasons.length > 0 && !reason)}
              onClick={handleConfirm}
            >
              {pending ? "Saving..." : label}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
