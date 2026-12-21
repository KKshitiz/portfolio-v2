import { AtSign, Github, Instagram, Linkedin, Youtube } from "lucide-react";
import type { SocialPlatform } from "@/lib/socials";

function XLogo({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size * 0.85}
      height={size * 0.85}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

const ICONS = {
  instagram: Instagram,
  youtube: Youtube,
  threads: AtSign,
  linkedin: Linkedin,
  github: Github,
  x: XLogo,
} satisfies Record<SocialPlatform, React.ComponentType<{ size?: number; className?: string }>>;

export function SocialIcon({
  platform,
  size = 16,
  className,
}: {
  platform: SocialPlatform;
  size?: number;
  className?: string;
}) {
  const Icon = ICONS[platform];
  return <Icon size={size} className={className} aria-hidden="true" />;
}
