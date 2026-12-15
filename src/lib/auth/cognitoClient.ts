import {
  CognitoUserPool,
  CognitoUser,
  CognitoUserAttribute,
  AuthenticationDetails,
  CognitoUserSession,
  CognitoRefreshToken
} from 'amazon-cognito-identity-js';
import { getConfig } from '../runtimeConfig';

async function getUserPool(): Promise<CognitoUserPool> {
  const config = await getConfig();
  const userPoolId = config.cognitoUserPoolId;
  
  if (!userPoolId || userPoolId.includes('placeholder') || !userPoolId.includes('_')) {
    throw new Error('AWS Cognito is not configured. Please set a valid UserPoolId (e.g., <region>_abcdef123) in your configuration.');
  }

  return new CognitoUserPool({
    UserPoolId: userPoolId,
    ClientId: config.cognitoClientId,
  });
}

export async function signUp(
  username: string,
  password: string,
  email: string,
  additionalAttributes?: Record<string, string>
): Promise<any> {
  const userPool = await getUserPool();
  const attributeList: CognitoUserAttribute[] = [];

  attributeList.push(
    new CognitoUserAttribute({
      Name: 'email',
      Value: email,
    })
  );

  if (additionalAttributes) {
    Object.entries(additionalAttributes).forEach(([key, value]) => {
      attributeList.push(
        new CognitoUserAttribute({
          Name: key,
          Value: value,
        })
      );
    });
  }

  return new Promise((resolve, reject) => {
    userPool.signUp(username, password, attributeList, [], (err, result) => {
      if (err) {
        reject(err);
      } else {
        resolve(result);
      }
    });
  });
}

export async function confirmSignUp(username: string, code: string): Promise<string> {
  const userPool = await getUserPool();
  const userData = {
    Username: username,
    Pool: userPool,
  };
  const cognitoUser = new CognitoUser(userData);

  return new Promise((resolve, reject) => {
    cognitoUser.confirmRegistration(code, true, (err, result) => {
      if (err) {
        reject(err);
      } else {
        resolve(result || 'SUCCESS');
      }
    });
  });
}

/**
 * Re-send the sign-up verification code to the user's email.
 * `username` is the username they signed up with (an unconfirmed user's
 * email alias is not active yet, so the email cannot be used here).
 */
export async function resendConfirmationCode(username: string): Promise<void> {
  const userPool = await getUserPool();
  const cognitoUser = new CognitoUser({ Username: username, Pool: userPool });
  return new Promise((resolve, reject) => {
    cognitoUser.resendConfirmationCode((err) => (err ? reject(err) : resolve()));
  });
}

/**
 * Step 1 of password reset: Cognito emails a 6-digit reset code.
 * Works with the username or the (verified) email alias.
 */
export async function forgotPassword(usernameOrEmail: string): Promise<void> {
  const userPool = await getUserPool();
  const cognitoUser = new CognitoUser({ Username: usernameOrEmail, Pool: userPool });
  return new Promise((resolve, reject) => {
    cognitoUser.forgotPassword({
      onSuccess: () => resolve(),
      onFailure: (err) => reject(err),
      // Fired when the code has been sent; the caller then collects it.
      inputVerificationCode: () => resolve(),
    });
  });
}

/** Step 2 of password reset: submit the emailed code and the new password. */
export async function confirmForgotPassword(
  usernameOrEmail: string,
  code: string,
  newPassword: string
): Promise<void> {
  const userPool = await getUserPool();
  const cognitoUser = new CognitoUser({ Username: usernameOrEmail, Pool: userPool });
  return new Promise((resolve, reject) => {
    cognitoUser.confirmPassword(code, newPassword, {
      onSuccess: () => resolve(),
      onFailure: (err) => reject(err),
    });
  });
}

export async function signIn(username: string, password: string): Promise<CognitoUserSession> {
  const userPool = await getUserPool();
  const userData = {
    Username: username,
    Pool: userPool,
  };
  const cognitoUser = new CognitoUser(userData);

  const authenticationDetails = new AuthenticationDetails({
    Username: username,
    Password: password,
  });

  return new Promise((resolve, reject) => {
    cognitoUser.authenticateUser(authenticationDetails, {
      onSuccess: (session) => {
        resolve(session);
      },
      onFailure: (err) => {
        reject(err);
      },
      newPasswordRequired: () => {
        reject(new Error('NEW_PASSWORD_REQUIRED'));
      },
    });
  });
}

/**
 * Signs out of Cognito. With a callback, the library also revokes the
 * refresh token at Cognito (fix round 4, TRM-B01), so a copy of it can't
 * mint new tokens later. If that call fails or takes too long, the local
 * sign-out still happens.
 */
const COGNITO_SIGN_OUT_TIMEOUT_MS = 5000;

export async function signOut(): Promise<void> {
  const userPool = await getUserPool();
  const cognitoUser = userPool.getCurrentUser();
  if (!cognitoUser) return;
  const revoked = await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), COGNITO_SIGN_OUT_TIMEOUT_MS);
    try {
      // On success the library revokes the refresh token, then clears local data.
      cognitoUser.signOut((err?: unknown) => {
        clearTimeout(timer);
        resolve(!err);
      });
    } catch {
      clearTimeout(timer);
      resolve(false);
    }
  });
  if (!revoked) {
    // Revoking failed or timed out: still clear this device's copy.
    try {
      cognitoUser.signOut();
    } catch {}
  }
}

export async function getCurrentSession(): Promise<CognitoUserSession | null> {
  try {
    const userPool = await getUserPool();
    const cognitoUser = userPool.getCurrentUser();
    if (!cognitoUser) {
      return null;
    }

    return new Promise((resolve) => {
      cognitoUser.getSession((err: any, session: CognitoUserSession | null) => {
        if (err || !session || !session.isValid()) {
          resolve(null);
        } else {
          resolve(session);
        }
      });
    });
  } catch (err: any) {
    console.warn("Cognito is not configured or UserPoolId is invalid, proceeding as guest session:", err.message);
    return null;
  }
}

export async function refreshSession(
  refreshTokenString: string,
  username: string
): Promise<CognitoUserSession> {
  const userPool = await getUserPool();
  const userData = {
    Username: username,
    Pool: userPool,
  };
  const cognitoUser = new CognitoUser(userData);
  const refreshToken = new CognitoRefreshToken({ RefreshToken: refreshTokenString });

  return new Promise((resolve, reject) => {
    cognitoUser.refreshSession(refreshToken, (err, session) => {
      if (err) {
        reject(err);
      } else {
        resolve(session);
      }
    });
  });
}
