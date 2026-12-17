// Production always requires verification, even if given a development value.
export const developmentMemberSignup = () =>
  process.env.NODE_ENV === 'development' && process.env.MEMBER_EMAIL_VERIFICATION !== 'required'

export const developmentInvitationsEnabled = () =>
  developmentMemberSignup() && process.env.MEMBER_DEV_INVITATIONS === 'enabled'

export const developmentFixedInvitationsEnabled = () =>
  developmentMemberSignup() && process.env.MEMBER_DEV_FIXED_INVITATIONS === 'enabled'

export const memberOperation = { memberOperation: Symbol('member account operation') }
export const developmentRegistration = Symbol('development registration')
