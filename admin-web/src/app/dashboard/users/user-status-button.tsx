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
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    setError("");

    startTransition(async () => {
      try {
        const result = await updateAccount(userId, change);

        if (!result.ok) {
          setError(result.message);
          return;
        }

        setOpen(false);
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
          setOpen(true);
        }}
      >
        {label}
      </Button>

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
              disabled={pending}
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
