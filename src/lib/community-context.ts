import reviews from "../data/community-reviews.json";
import images from "../data/community-images.json";

type CommunityReview = (typeof reviews)[number];
type CommunityImage = (typeof images)[number];

function normalizePeople(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

export function reviewsForPeople(value: string): CommunityReview[] {
  const normalized = ` ${normalizePeople(value)} `;
  const matches = reviews.filter((review) =>
    review.aliases.some((alias) => normalized.includes(` ${normalizePeople(alias)} `)),
  );
  const specificEmbera = matches.some((review) => review.id.startsWith("embera-") && review.id !== "embera-profile");
  const withoutGenericEmbera = specificEmbera ? matches.filter((review) => review.id !== "embera-profile") : matches;
  const consultationFirst = [...withoutGenericEmbera].sort((a, b) => {
    const priority = (review: CommunityReview) => review.sourceType.toLowerCase().includes("consulta") ? 0 : 1;
    return priority(a) - priority(b);
  });
  return consultationFirst.slice(0, 3);
}

export function imageForCommunity(community: {
  id?: number | string;
  name?: string;
  people?: string;
  municipality?: string;
  department?: string;
  imageUrl?: string | null;
  imageCredit?: string | null;
  imageSourceUrl?: string | null;
}) {
  const isSeededPlaceholder = !community.imageUrl
    || community.imageUrl === "/assets/comunidad.webp"
    || community.imageUrl === "/assets/communities/embera-village.jpg";
  if (!isSeededPlaceholder && community.imageUrl) {
    return {
      url: community.imageUrl,
      credit: community.imageCredit || "Fuente registrada en la ficha",
      sourceUrl: community.imageSourceUrl || "",
      illustrative: false,
    };
  }

  const identity = [community.id, community.name, community.people, community.municipality, community.department].join("|");
  let hash = 2166136261;
  for (let index = 0; index < identity.length; index += 1) {
    hash ^= identity.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  const image: CommunityImage = images[(hash >>> 0) % images.length];
  return { ...image, illustrative: true };
}
