export interface ApiResponse<T> {
  data: T;
  config?: {
    iiif_url?: string;
    website_url?: string;
  };
}

export async function request<T>(url: string): Promise<ApiResponse<T>> {
  const response = await fetch(url, {
    headers: {
      'AIC-User-Agent': 'AIC-Art-Gallery-Student (educational project)',
    },
  });

  if (!response.ok) {
    throw new Error(`Ошибка Art Institute API: ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as ApiResponse<T>;
}
