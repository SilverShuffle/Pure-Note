declare global {
  namespace Express {
    interface Request {
      /** Set by the `auth` middleware after a valid JWT is verified. */
      userId?: string;
    }
  }
}

export {};
