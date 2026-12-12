import { useState } from "react";
import type { User } from "./types";

export function UserAvatar({
  user,
  size = 40,
  className = "",
}: {
  user: Pick<User, "name" | "avatarUrl">;
  size?: number;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (user.avatarUrl && failedUrl !== user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(user.avatarUrl)}
        className={`shrink-0 rounded-full bg-neutral-800 object-cover ring-1 ring-white/10 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-neutral-800 font-semibold text-neutral-200 ring-1 ring-white/10 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {user.name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}
