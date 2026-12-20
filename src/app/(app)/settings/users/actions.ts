"use server";

import { revalidatePath } from "next/cache";
import { cleanAccessPaths } from "@/lib/access";
import { addUser, getCurrentUser } from "@/lib/data";
import type { Profile, Role } from "@/lib/data/types";
import { allRoles, roleLabels } from "@/lib/labels";
import { mobileOf } from "@/lib/mobile";

export type CreateUserInput = {
  name: string;
  role: Role;
  designation: string;
  mobile: string;
  email?: string;
  godownIds?: string[];
  accessPaths?: string[] | null;
};

export type CreateUserResult = { ok: true; user: Profile } | { ok: false; problem: string };

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Settings › Users & roles › Add user: validates input and adds a new staff member or admin (owner only). */
export async function createUserAction(input: CreateUserInput): Promise<CreateUserResult> {
  if ((await getCurrentUser()).role !== "owner") {
    return { ok: false, problem: "Only the owner can add users." };
  }

  const name = clean(input?.name, 60);
  if (name.length < 2 || !/\p{L}/u.test(name)) {
    return { ok: false, problem: "Enter the person's full name." };
  }

  const role = input?.role;
  if (!allRoles.includes(role)) {
    return { ok: false, problem: "Choose a valid role." };
  }

  const mobile = mobileOf(clean(input?.mobile, 20));
  if (mobile.length !== 10) {
    return { ok: false, problem: "Enter a 10-digit mobile number." };
  }

  const rawDesignation = clean(input?.designation, 40);
  const designation = rawDesignation || (role === "owner" ? "Admin" : roleLabels[role]);
  if (designation.length < 2) {
    return { ok: false, problem: "Enter a designation (like Retail manager or Driver)." };
  }

  const email = clean(input?.email, 100);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, problem: "Enter a valid email address, or leave it blank." };
  }

  const godownIds = Array.isArray(input?.godownIds) ? input.godownIds.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : undefined;
  const accessPaths = input?.accessPaths === null ? undefined : cleanAccessPaths(input?.accessPaths);

  // Labour never signs in, so it gets no screens or godowns.
  const res = await addUser({ name, role, designation, mobile, email: email || undefined, godownIds: role === "labour" ? undefined : godownIds, accessPaths: role === "labour" ? undefined : accessPaths });
  if (!res.ok) return res;

  revalidatePath("/settings/users");
  revalidatePath("/people");
  revalidatePath(`/people/${res.user.id}`);
  revalidatePath("/people", "layout");
  revalidatePath("/settings/godowns");
  revalidatePath("/sysadmin");
  revalidatePath("/login");
  return res;
}
