import { Avatar, type AvatarProps } from "@/components/ui/avatar";
import { repColorIdFromHex } from "./rep-color-id";

export interface RepAvatarProps extends Omit<AvatarProps, "colorId"> {
  /** The hex stored on the rep. */
  color: string;
}

/** An `Avatar` for a stored rep. A removed rep has no palette colour and shows in neutral grey. */
export function RepAvatar({ color, style, ...props }: RepAvatarProps) {
  const colorId = repColorIdFromHex(color);
  const neutral = colorId ? undefined : { backgroundColor: "var(--fg-3)" };
  return <Avatar colorId={colorId} style={{ ...neutral, ...style }} {...props} />;
}
