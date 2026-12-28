import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";

const { ethers } = await network.connect();

describe("ConsentAuditRegistry", function () {
  async function deploy() {
    const [writer, other] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("ConsentAuditRegistry");
    const contract = await Factory.deploy(writer.address);
    await contract.waitForDeployment();
    return { contract, writer, other };
  }

  it("records only the four allowed event types and exposes proof data", async function () {
    const { contract } = await deploy();
    const consentRef = ethers.keccak256(ethers.toUtf8Bytes("opaque-consent"));
    const commitment = ethers.keccak256(ethers.toUtf8Bytes("keyed-commitment"));
    for (const eventType of [0, 1, 2, 3]) {
      const key = ethers.keccak256(ethers.toUtf8Bytes(`event-${eventType}`));
      const receipt = await (await contract.recordEvent(key, eventType, consentRef, commitment)).wait();
      const event = receipt.logs.find(log => log.fragment?.name === "ConsentAuditRecorded");
      assert.deepEqual(Array.from(event.args).slice(0, 4), [key, consentRef, BigInt(eventType), commitment]);
      assert.equal(typeof event.args[4], "bigint");
      assert.equal(await contract.hasEvent(key), true);
      const record = await contract.getAuditRecord(key);
      assert.equal(record.exists, true);
      assert.equal(record.eventType, BigInt(eventType));
      assert.equal(record.commitmentHash, commitment);
    }
  });

  it("rejects writes by anyone except the configured AA writer", async function () {
    const { contract, other } = await deploy();
    await assert.rejects(contract.connect(other).recordEvent(ethers.ZeroHash, 0, ethers.ZeroHash, ethers.ZeroHash), /writer only/);
  });

  it("rejects unsupported event types and duplicate event keys", async function () {
    const { contract } = await deploy();
    const eventKey = ethers.keccak256(ethers.toUtf8Bytes("event-2"));
    const ref = ethers.keccak256(ethers.toUtf8Bytes("ref"));
    const hash = ethers.keccak256(ethers.toUtf8Bytes("hash"));
    await assert.rejects(contract.recordEvent(eventKey, 4, ref, hash), /invalid event type/);
    await contract.recordEvent(eventKey, 0, ref, hash);
    await assert.rejects(contract.recordEvent(eventKey, 0, ref, hash), /event already recorded/);
  });
});
