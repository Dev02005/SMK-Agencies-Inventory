"use client";

import { LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/login/actions";
import { sysAdminSignOut } from "@/app/sysadmin/actions";
import { Avatar } from "@/components/ui/avatar";
import type { Profile, Role } from "@/lib/data/types";
import { forgetSignedIn, roleLabels } from "@/lib/roles";

export function ProfileMenu({ user, role }: { user: Profile; role: Role }) {
  const isSysAdmin = user.id === "u-sysadmin";
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${user.fullName}, ${roleLabels[role]}`}
        className="rounded-full hover:opacity-90"
      >
        <Avatar person={user} className="size-9 bg-hairline text-[13px] text-ink-secondary" />
      </button>
      {open && (
        <div role="menu" className="surface animate-pop-in absolute right-0 top-11 z-40 w-72 p-2 shadow-raised">
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <Avatar person={user} className="size-11 bg-accent-soft text-[15px] text-accent" />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-ink">{user.fullName}</p>
              <p className="text-[13px] text-ink-secondary">{isSysAdmin ? "System Admin" : roleLabels[role]}</p>
            </div>
          </div>
          <div className="mt-1 border-t border-hairline pt-1">
            {isSysAdmin ? (
              <Link
                href="/sysadmin"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-[15px] font-medium text-accent hover:bg-card-subtle"
              >
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden />
                Sys Admin console
              </Link>
            ) : (
              <Link
                href="/settings/account"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-[15px] text-ink-secondary hover:bg-card-subtle"
              >
                <UserRound size={16} strokeWidth={1.75} aria-hidden />
                Edit profile &amp; account
              </Link>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                forgetSignedIn();
                void (isSysAdmin ? sysAdminSignOut() : signOut());
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-[15px] text-ink-secondary hover:bg-card-subtle"
            >
              <LogOut size={16} strokeWidth={1.75} aria-hidden />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
