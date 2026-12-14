/** Failures the adapters report, so the screens can word them. */

/** The server could not be reached (no internet, timeout). */
export class OfflineError extends Error {
  constructor() {
    super('The server could not be reached.');
    this.name = 'OfflineError';
  }
}

/** The server answered with an error; `message` is the API's. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** The session ended (401): the parent signs in again. */
export class SessionExpiredError extends Error {
  constructor() {
    super('The session ended.');
    this.name = 'SessionExpiredError';
  }
}

/** The backend does not let guardians read the capture rules yet. */
export class CaptureRulesUnavailableError extends Error {
  constructor() {
    super('The capture rules are not available to guardians.');
    this.name = 'CaptureRulesUnavailableError';
  }
}
