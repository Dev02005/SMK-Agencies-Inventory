"use client";

import { useUserAccess } from "@/lib/roles";
import { visibleSections } from "@/lib/sections";
import { ModuleCard } from "./module-card";

/** Every module the current user can open, as OrbWeather-style cards. */
export function ModuleGrid() {
  const { role, accessPaths } = useUserAccess();
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
      {visibleSections(role, accessPaths)
        .filter((section) => !section.inside)
        .map((section) => (
        <ModuleCard key={section.href} section={section} />
      ))}
    </div>
  );
}
