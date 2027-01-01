/** A problem we expect and can explain. Anything else becomes a 500 without details. */
export class AppError extends Error {
  readonly status: number;
  readonly problems: string[];

  constructor(status: number, ...problems: string[]) {
    super(problems.join(" "));
    this.status = status;
    this.problems = problems;
  }
}

export const notFound = (what: string) => new AppError(404, `This ${what} no longer exists.`);
