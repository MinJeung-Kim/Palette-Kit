/** Thrown by `UserRepository.create` when the email is already registered. */
export class DuplicateEmailError extends Error {
  constructor() {
    super('Email is already registered');
    this.name = 'DuplicateEmailError';
  }
}
