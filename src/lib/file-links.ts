/** Where an uploaded file opens (app/api/files/[id]); ?download=1 saves it instead. */
export const fileHref = (id: string) => `/api/files/${id}`;
