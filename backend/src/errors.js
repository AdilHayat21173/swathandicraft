export class RequestError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function dataOrThrow({ data, error }) {
  // The database raises 40001 when the draft changed since it was loaded.
  if (error?.code === "40001") throw new RequestError(409, error.message);
  if (error) throw new Error(error.message);
  return data;
}
