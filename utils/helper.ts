export const getBackendBaseUrl = (): string => {
  return (process.env.BACKEND_URL || '').replace(/\/+$/, '');
};

export const formatImageUrl = (productImageUrl?: string | null): string => {
  if (!productImageUrl) return '';
  const trimmed = String(productImageUrl).trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return '';

  if (/^(https?:|blob:|data:)/i.test(trimmed)) {
    return trimmed;
  }

  const baseUrl = getBackendBaseUrl();
  const cleanPath = trimmed.replace(/^\/+/, '');
  return baseUrl ? `${baseUrl}/${cleanPath}` : `/${cleanPath}`;
};
  
  

export const screenWidth: any = typeof window !== "undefined" ? window.innerWidth : '';
export const screenHeight: any = typeof window !== "undefined" ? window.innerHeight : '';