"use server";

import { revalidatePath } from "next/cache";
import { cleanAccessPaths } from "@/lib/access";
import { getCurrentUser, updateStaffDetails } from "@/lib/data";
import type { Role } from "@/lib/data/types";
import { allRoles } from "@/lib/labels";
import { mobileOf } from "@/lib/mobile";

export type StaffResult = { ok: true } | { ok: false; problem: string };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** The owner changes a user's name, role, mobile number, email, designation, vehicle, godowns, and screen access. */
export async function updateStaff(
  id: string,
  input: {
    name: string;
    role?: Role;
    mobile: string;
    email?: string;
    designation: string;
    vehicleId?: string;
    godownIds?: string[];
    accessPaths?: string[] | null;
  },
): Promise<StaffResult> {
  if ((await getCurrentUser()).role !== "owner") return { ok: false, problem: "Only the owner can edit users." };
  const name = text(input?.name, 60);
  if (name.length < 2 || !/\p{L}/u.test(name)) return { ok: false, problem: "Enter the name." };
  const mobile = mobileOf(text(input?.mobile, 20));
  if (mobile.length !== 10) return { ok: false, problem: "Enter the 10-digit mobile number." };
  const designation = text(input?.designation, 40);
  if (designation.length < 2) return { ok: false, problem: "Enter the designation, like Driver or Retail manager." };
  const role = input?.role && allRoles.includes(input.role) ? input.role : undefined;
  const email = text(input?.email, 100);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, problem: "Enter a valid email address, or leave it blank." };
  }
  const vehicleId = typeof input.vehicleId === "string" ? input.vehicleId : undefined;
  const godownIds = Array.isArray(input.godownIds) ? input.godownIds.filter((g): g is string => typeof g === "string" && g.trim().length > 0) : undefined;
  const accessPaths = input.accessPaths === null ? null : input.accessPaths !== undefined ? cleanAccessPaths(input.accessPaths) : undefined;

  const res = await updateStaffDetails(String(id), {
    name,
    role,
    mobile,
    email,
    designation,
    vehicleId,
    godownIds,
    accessPaths,
  });
  if (res.ok) {
    revalidatePath("/people");
    revalidatePath(`/people/${id}`);
    revalidatePath("/people", "layout");
    revalidatePath("/settings/users");
    revalidatePath("/settings/godowns");
    revalidatePath("/fleet", "layout");
    revalidatePath("/sales");
    revalidatePath("/sysadmin");
  }
  return res;
}
