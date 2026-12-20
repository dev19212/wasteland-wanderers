import { createFileRoute } from "@tanstack/react-router";
import { Afterfall } from "../game/Afterfall";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Afterfall — Build What Comes After" },
      { name: "description", content: "Explore, scavenge, fight, and build without limits in a post-apocalyptic open-world voxel sandbox." },
      { property: "og:title", content: "Afterfall — Build What Comes After" },
      { property: "og:description", content: "A relaxed-survival voxel sandbox in a world worth rebuilding." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Afterfall,
});
