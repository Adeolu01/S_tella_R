import assert from "node:assert/strict";
import { StrKey } from "@stellar/stellar-sdk";
import {
  buildUserMuxedDeposit,
  decodeMuxedContractAddress,
  deriveMuxedId,
  encodeMuxedContractAddress,
  isValidMuxedContractAddress,
} from "./muxed-deposit";

const SAMPLE_CONTRACT =
  "CBZAPWINBEP3OD5OJGF53R5FHTHDPRMU5ANA3YEKLIQBIPB42DEGMFX5";

// 1. Round-trip CAP-0084 muxed contract encoding (`W...`, 69 chars)
{
  const muxedId = BigInt("1162690160");
  const encoded = encodeMuxedContractAddress(SAMPLE_CONTRACT, muxedId);

  assert.equal(encoded.startsWith("W"), true, "CAP-0084 must start with W");
  assert.equal(encoded.length, 69, "CAP-0084 muxed contract must be 69 chars");
  assert.equal(isValidMuxedContractAddress(encoded), true);

  const decoded = decodeMuxedContractAddress(encoded);
  assert.equal(decoded.contractId, SAMPLE_CONTRACT);
  assert.equal(decoded.muxedId, muxedId);
  assert.equal(StrKey.isValidContract(decoded.contractId), true);
}

// 2. Supports full 64-bit unsigned boundary values (0 and 2^64 - 1)
{
  const maxU64 = (BigInt(1) << BigInt(64)) - BigInt(1);
  for (const id of [BigInt(0), BigInt(1), maxU64]) {
    const w = encodeMuxedContractAddress(SAMPLE_CONTRACT, id);
    const decoded = decodeMuxedContractAddress(w);
    assert.equal(decoded.contractId, SAMPLE_CONTRACT);
    assert.equal(decoded.muxedId, id);
  }
}

// 3. Deterministic case-insensitive user ID derivation
{
  const a = deriveMuxedId("  @Alice ");
  const b = deriveMuxedId("@alice");
  const c = deriveMuxedId("@bob");

  assert.equal(a, b, "same user handle must produce identical muxedId");
  assert.notEqual(a, c, "distinct handles must produce distinct muxedIds");
  assert.equal(a > BigInt(0), true);
}

// 4. Rejects corrupted checksum & non-W addresses
{
  const valid = encodeMuxedContractAddress(SAMPLE_CONTRACT, BigInt(42));
  const lastChar = valid[valid.length - 1];
  const tampered = valid.slice(0, -1) + (lastChar === "A" ? "B" : "A");

  assert.equal(isValidMuxedContractAddress(tampered), false);
  assert.equal(isValidMuxedContractAddress(SAMPLE_CONTRACT), false);
  assert.throws(() => encodeMuxedContractAddress("NOT_A_CONTRACT", BigInt(1)));
  assert.throws(() => encodeMuxedContractAddress(SAMPLE_CONTRACT, BigInt(-1)));
}

// 5. High-level descriptor helper
{
  const desc = buildUserMuxedDeposit("@tella_judge", SAMPLE_CONTRACT);
  assert.equal(desc.routerContractId, SAMPLE_CONTRACT);
  assert.equal(isValidMuxedContractAddress(desc.muxedAddress), true);
}

console.log("[test] muxed-deposit CAP-0084 checks passed");
