import { LogtoClient, type LogtoNativeConfig } from "@logto/rn";

/**
 * A Logto client bound to an isolated staging storage prefix so signing into a new account
 * never clears or mutates the currently active account's `logto.<appId>.*` tokens while the
 * browser auth session is open.
 */
export class StagingLogtoClient extends LogtoClient {
  constructor(config: LogtoNativeConfig, stagingSlot: string) {
    super(config);
    // `SecureStorage` derives every AsyncStorage / SecureStore key from `this.id`, and
    // `StandardLogtoClient`'s `adapter.storage` holds this exact instance.
    (this.storage as unknown as { id: string }).id = stagingSlot;
  }
}
