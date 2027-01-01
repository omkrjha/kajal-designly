import type { Content, Message, NewLink, Order, Picture, ProductFile } from "@kajal/content";
import { RequestError, request } from "@/shared/requests";
import { API } from "@/shared/settings";
import { shrinkPicture } from "@/shared/shrinkPicture";

export interface Stored { revision: number; content: Content }
export type OrderRow = Order & { downloads: number };

const upload = async (file: File) => (await request<{ picture: string }>(`${API}/pictures`, { method: "POST", body: file, headers: { "content-type": file.type } })).picture;

export const api = {
  whoAmI: async () => (await request<{ email: string | null }>(`${API}/session`)).email,
  signIn: async (email: string, password: string) => (await request<{ email: string }>(`${API}/session`, { method: "POST", json: { email, password } })).email,
  signOut: () => request(`${API}/session`, { method: "DELETE" }),
  load: () => request<Stored>(`${API}/content/all`),
  save: async (stored: Stored) => (await request<{ revision: number }>(`${API}/content`, { method: "PUT", json: stored })).revision,

  async addPicture(file: File): Promise<Pick<Picture, "src" | "ratio">> {
    const small = await shrinkPicture(file), image = await createImageBitmap(small).catch(() => null);
    if (!image || !/^image\/(png|jpeg|webp)$/.test(small.type)) throw new RequestError(415, ["Choose a PNG, JPG or WebP picture."]);
    return { src: await upload(small), ratio: Math.round((image.width / image.height) * 10_000) / 10_000 };
  },
  async addFilm(file: File): Promise<string> {
    if (file.type !== "video/mp4") throw new RequestError(415, ["Choose an MP4 film."]);
    if (file.size > 15 * 1024 * 1024) throw new RequestError(413, ["This film is larger than 15 MB. Export it again at 1280 by 720 pixels."]);
    return upload(file);
  },

  messages: () => request<Message[]>(`${API}/messages`),
  markMessage: (id: string, read: boolean) => request(`${API}/messages/${id}`, { method: "PUT", json: { read } }),
  removeMessage: (id: string) => request(`${API}/messages/${id}`, { method: "DELETE" }),
  orders: () => request<OrderRow[]>(`${API}/orders`),
  refund: (id: string) => request(`${API}/orders/${id}/refund`, { method: "POST" }),
  sendAgain: (id: string) => request<NewLink>(`${API}/orders/${id}/send-again`, { method: "POST" }),

  files: (productId: string) => request<ProductFile[]>(`${API}/products/${productId}/files`),
  addFile: (productId: string, file: File) => request<ProductFile>(`${API}/products/${productId}/files?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file, headers: { "content-type": "application/octet-stream" } }),
  removeFile: (productId: string, id: string) => request(`${API}/products/${productId}/files/${id}`, { method: "DELETE" }),
};
