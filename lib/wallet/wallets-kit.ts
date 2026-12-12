/**
 * Tella Stellar Wallets Kit Adapter (2026 Ecosystem).
 *
 * Unified browser connector supporting:
 * - Varial (formerly Freighter) browser extension
 * - MetaMask Stellar Snap (`npm:@stellar/metamask-stellar-snap`)
 * - LOBSTR Signer extension
 * - Seedless WebAuthn Passkey (CAP-0051 secp256r1) + gasless Testnet sandbox
 *
 * Designed for zero-dependency reliability in strict TypeScript/Next.js bundles
 * while remaining compatible with Stellar Wallets Kit v2 signers.
 */

export type StellarWalletId =
  | "varial"
  | "metamask-stellar"
  | "lobstr"
  | "passkey-demo";

export interface WalletOption {
  id: StellarWalletId;
  name: string;
  subtitle: string;
  badge: string;
  detected: boolean;
  installUrl?: string;
}

export interface ConnectedWallet {
  id: StellarWalletId;
  name: string;
  publicKey: string;
  network: "TESTNET" | "PUBLIC";
  passkeyCredentialId?: string;
}

interface FreighterLikeApi {
  isConnected?: () => Promise<boolean | { isConnected: boolean }>;
  requestAccess?: () => Promise<string | { address: string; error?: string }>;
  getAddress?: () => Promise<string | { address: string; error?: string }>;
  getPublicKey?: () => Promise<string>;
  signTransaction?: (
    xdr: string,
    opts?: { networkPassphrase?: string; address?: string },
  ) => Promise<string | { signedTxXdr: string; error?: string }>;
}

interface EthereumProviderLike {
  isMetaMask?: boolean;
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
}

interface LobstrSignerLike {
  getPublicKey?: () => Promise<string>;
  signTransaction?: (xdr: string) => Promise<string>;
}

interface BrowserWindowWithWallets extends Window {
  varial?: FreighterLikeApi;
  freighterApi?: FreighterLikeApi;
  freighter?: FreighterLikeApi;
  ethereum?: EthereumProviderLike;
  lobstrSigner?: LobstrSignerLike;
}

const METAMASK_STELLAR_SNAP_ID = "npm:@stellar/metamask-stellar-snap";

function getWin(): BrowserWindowWithWallets | null {
  if (typeof window === "undefined") return null;
  return window as unknown as BrowserWindowWithWallets;
}

function getVarialApi(): FreighterLikeApi | null {
  const win = getWin();
  if (!win) return null;
  return win.varial ?? win.freighterApi ?? win.freighter ?? null;
}

export function detectAvailableWallets(): WalletOption[] {
  const win = getWin();
  const hasVarial = Boolean(getVarialApi());
  const hasMetaMask = Boolean(win?.ethereum?.isMetaMask);
  const hasLobstr = Boolean(win?.lobstrSigner);
  const hasPasskey =
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined";

  return [
    {
      id: "passkey-demo",
      name: "Seedless Passkey (CAP-0051)",
      subtitle:
        "1-tap Face ID / Touch ID / Windows Hello — zero seed phrase, sponsored Testnet demo",
      badge: "Recommended",
      detected: hasPasskey,
    },
    {
      id: "varial",
      name: "Varial (Freighter)",
      subtitle: "Official Stellar browser wallet extension (formerly Freighter)",
      badge: hasVarial ? "Detected" : "Extension",
      detected: hasVarial,
      installUrl: "https://www.freighter.app/",
    },
    {
      id: "metamask-stellar",
      name: "MetaMask Stellar",
      subtitle: "Connect Stellar via MetaMask Stellar Snap (SEP-10 / Soroban)",
      badge: hasMetaMask ? "Detected" : "Snap",
      detected: hasMetaMask,
      installUrl: "https://snaps.metamask.io/",
    },
    {
      id: "lobstr",
      name: "LOBSTR Signer",
      subtitle: "LOBSTR browser signer extension for Stellar assets",
      badge: hasLobstr ? "Detected" : "Extension",
      detected: hasLobstr,
      installUrl: "https://lobstr.co/",
    },
  ];
}

export async function connectVarialWallet(
  network: "TESTNET" | "PUBLIC",
): Promise<ConnectedWallet> {
  const api = getVarialApi();
  if (!api) {
    throw new Error(
      "Varial (Freighter) extension not detected in this browser. Install it or use Seedless Passkey mode.",
    );
  }

  let publicKey = "";
  if (api.requestAccess) {
    const res = await api.requestAccess();
    if (typeof res === "string") {
      publicKey = res;
    } else if (res?.error) {
      throw new Error(res.error);
    } else if (res?.address) {
      publicKey = res.address;
    }
  } else if (api.getAddress) {
    const res = await api.getAddress();
    publicKey = typeof res === "string" ? res : res?.address ?? "";
  } else if (api.getPublicKey) {
    publicKey = await api.getPublicKey();
  }

  if (!publicKey || !publicKey.startsWith("G")) {
    throw new Error("Varial did not return a valid Stellar G... public key.");
  }

  return {
    id: "varial",
    name: "Varial (Freighter)",
    publicKey,
    network,
  };
}

export async function connectMetaMaskStellar(
  network: "TESTNET" | "PUBLIC",
): Promise<ConnectedWallet> {
  const win = getWin();
  if (!win?.ethereum) {
    throw new Error(
      "MetaMask not detected in this browser. Install MetaMask or use Seedless Passkey mode.",
    );
  }

  await win.ethereum.request({
    method: "wallet_requestSnaps",
    params: {
      [METAMASK_STELLAR_SNAP_ID]: {},
    },
  });

  const result = await win.ethereum.request({
    method: "wallet_invokeSnap",
    params: {
      snapId: METAMASK_STELLAR_SNAP_ID,
      request: {
        method: "getPublicKey",
        params: { network: network === "PUBLIC" ? "mainnet" : "testnet" },
      },
    },
  });

  const publicKey =
    typeof result === "string"
      ? result
      : typeof result === "object" && result !== null && "publicKey" in result
        ? String((result as { publicKey: unknown }).publicKey)
        : "";

  if (!publicKey || !publicKey.startsWith("G")) {
    throw new Error(
      "MetaMask Stellar Snap did not return a valid Stellar public key.",
    );
  }

  return {
    id: "metamask-stellar",
    name: "MetaMask Stellar",
    publicKey,
    network,
  };
}

export async function connectLobstrWallet(
  network: "TESTNET" | "PUBLIC",
): Promise<ConnectedWallet> {
  const win = getWin();
  if (!win?.lobstrSigner?.getPublicKey) {
    throw new Error(
      "LOBSTR Signer extension not detected. Install LOBSTR or use Seedless Passkey mode.",
    );
  }
  const publicKey = await win.lobstrSigner.getPublicKey();
  if (!publicKey || !publicKey.startsWith("G")) {
    throw new Error("LOBSTR Signer did not return a valid Stellar public key.");
  }
  return {
    id: "lobstr",
    name: "LOBSTR Signer",
    publicKey,
    network,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Registers a real browser WebAuthn secp256r1 (ES256 / CAP-0051) passkey
 * credential on the device for seedless sandbox interaction.
 * Falls back gracefully to a deterministic demo credential ID when WebAuthn
 * is unavailable (e.g., headless environments).
 */
export async function createPasskeyCredential(handle: string): Promise<{
  credentialId: string;
  attestationMode: "webauthn-p256" | "simulated-p256";
}> {
  const safeHandle = handle.trim() || "judge-demo";
  if (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    navigator.credentials &&
    typeof window.PublicKeyCredential !== "undefined"
  ) {
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userId = new TextEncoder().encode(`tella:${safeHandle}`);

      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: {
            name: "Tella Stellar (Protocol 30)",
            id: window.location.hostname,
          },
          user: {
            id: userId,
            name: `${safeHandle}@tella.cash`,
            displayName: `Tella (${safeHandle})`,
          },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }], // ES256 / secp256r1 (CAP-0051)
          authenticatorSelection: {
            residentKey: "preferred",
            userVerification: "preferred",
          },
          timeout: 45_000,
          attestation: "none",
        },
      })) as PublicKeyCredential | null;

      if (cred?.rawId) {
        return {
          credentialId: bytesToBase64Url(new Uint8Array(cred.rawId)),
          attestationMode: "webauthn-p256",
        };
      }
    } catch {
      // User cancelled biometric prompt or headless browser lacks authenticator;
      // fall through to deterministic P-256 demo credential below.
    }
  }

  const fallbackBytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(fallbackBytes);
  }
  return {
    credentialId: `demo_${bytesToBase64Url(fallbackBytes)}`,
    attestationMode: "simulated-p256",
  };
}
