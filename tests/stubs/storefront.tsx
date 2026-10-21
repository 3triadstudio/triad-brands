/** Data hooks return empty results: widgets must render an empty state, not throw. */
export const useSiteSettings = () => ({ data: undefined });
export const useSocialLinks = () => ({ data: [] });
export const useProducts = () => ({ data: [] });
export const useProjects = () => ({ data: [] });
export const useServices = () => ({ data: [] });
export const useHeroSlides = () => ({ data: [] });
export const usePublishedPage = () => ({ data: null });
export const defaultContacts = {
  phone: "0700000000",
  whatsapp: "254700000000",
  email: "studio@example.com",
};
export const normalizeWhatsappNumber = (raw?: string | null) =>
  (raw ?? "").replace(/\D/g, "") || "254700390157";
export const waLink = (whatsapp: string | null | undefined, text: string) =>
  `https://wa.me/${normalizeWhatsappNumber(whatsapp)}?text=${encodeURIComponent(text)}`;
export const logClick = async () => {};
export const logWhatsappLead = async () => {};
export const settleBeforeLeaving = async () => {};
