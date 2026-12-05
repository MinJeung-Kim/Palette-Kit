import { Injectable, type PipeTransform } from '@nestjs/common';
import {
  parseChangePasswordInput,
  parseDeleteAccountInput,
  parseLoginInput,
  parseRegisterInput,
  type ChangePasswordInput,
  type Credentials,
  type DeleteAccountInput,
} from './auth.validators.js';

/** Turns a decrypted registration body into validated credentials. */
@Injectable()
export class RegisterInputPipe implements PipeTransform<unknown, Credentials> {
  transform(body: unknown): Credentials {
    return parseRegisterInput(body);
  }
}

/** Turns a decrypted login body into validated credentials. */
@Injectable()
export class LoginInputPipe implements PipeTransform<unknown, Credentials> {
  transform(body: unknown): Credentials {
    return parseLoginInput(body);
  }
}

/** 복호화한 비밀번호 변경 본문을 검증한다 */
@Injectable()
export class ChangePasswordInputPipe implements PipeTransform<unknown, ChangePasswordInput> {
  transform(body: unknown): ChangePasswordInput {
    return parseChangePasswordInput(body);
  }
}

/** 복호화한 탈퇴 본문을 검증한다 */
@Injectable()
export class DeleteAccountInputPipe implements PipeTransform<unknown, DeleteAccountInput> {
  transform(body: unknown): DeleteAccountInput {
    return parseDeleteAccountInput(body);
  }
}
