export { getSession } from './api'
export { FormError, PasswordField } from './components/AuthField'
export { AuthLayout } from './components/AuthLayout'
export { EmailCodeFlow, type EmailCodeStart } from './components/EmailCodeFlow'
export { LoginForm } from './components/LoginForm'
export { SignUpForm } from './components/SignUpForm'
export { useChangePassword, useHasPassword, useSignOut } from './hooks/useAuthMutations'
export { useSession, type SessionState } from './hooks/useSession'
export { safeRedirect } from './redirect'
export { useAccountDeletedNotice } from './hooks/useAccountDeletedNotice'
export {
  CODE_LENGTH,
  codeErrorKind,
  EXPIRED_CODE_MESSAGE,
  loadPendingCode,
  RESEND_AFTER_SECONDS,
  resendCountdownLabel,
  secondsUntil,
  TOO_MANY_ATTEMPTS_MESSAGE,
  WRONG_CODE_MESSAGE,
} from './emailCode'
export { CodeSlots } from './components/CodeSlots'
export { SigningInScreen } from './components/SigningInScreen'
export {
  authSearchSchema,
  callbackSearchSchema,
  changePasswordSchema,
  changePasswordSchemaFor,
  PASSWORD_MIN_LENGTH,
} from './schemas'
export type { ChangePasswordValues } from './schemas'
export { authErrorMessage } from './errors'

// Lo que usan otras features (6.10): se entra por aquí, no por la ruta.
export { markAccountDeleted } from './accountDeleted'
export { signOut } from './api'
export { Spinner } from './components/Spinner'
