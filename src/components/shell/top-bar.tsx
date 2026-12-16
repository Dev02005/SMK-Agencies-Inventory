import Image from "next/image";
import Link from "next/link";
import { NotificationBell } from "@/components/notifications/notification-bell";
import type { Profile, Role } from "@/lib/data/types";
import type { Notice } from "@/lib/notices";
import { ProfileMenu } from "./profile-menu";
import { SearchBox } from "./search-box";
import { PRIMARY_LOGO } from "@/lib/firm-logo";

export function TopBar({
  user,
  role,
  accessPaths,
  notices,
}: {
  user: Profile;
  role: Role;
  accessPaths?: string[];
  notices: Promise<Notice[]>;
}) {
  return (
    <header className="frosted sticky top-0 z-30 border-b border-hairline pt-[env(safe-area-inset-top)] print:hidden">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 md:px-8">
        <Link href="/" className="flex items-center gap-2 md:hidden">
          <Image src={PRIMARY_LOGO} alt="Sri Kameswari Agencies" width={110} height={46} priority unoptimized className="h-7 w-auto object-contain" />
        </Link>

        <SearchBox role={role} accessPaths={accessPaths} className="hidden md:block" />

        <div className="ml-auto flex items-center gap-2.5">
          <NotificationBell notices={notices} role={role} profileId={user.id} />
          <ProfileMenu user={user} role={role} />
        </div>
      </div>
    </header>
  );
}
