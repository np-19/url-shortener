import {
  snowflakeCustomEpoch,
  snowflakeMachineId,
  snowflakeMachineIdBits,
  snowflakeSequenceBits,
} from "../config/constants.js";

if (!Number.isInteger(snowflakeCustomEpoch) || snowflakeCustomEpoch < 0) {
  throw new Error("Invalid SNOWFLAKE_CUSTOM_EPOCH: expected non-negative integer");
}
if (!Number.isInteger(snowflakeMachineIdBits) || snowflakeMachineIdBits < 0 || snowflakeMachineIdBits > 22) {
  throw new Error("Invalid SNOWFLAKE_MACHINE_ID_BITS: expected integer in 0..22");
}
if (!Number.isInteger(snowflakeSequenceBits) || snowflakeSequenceBits < 0 || snowflakeSequenceBits > 22) {
  throw new Error("Invalid SNOWFLAKE_SEQUENCE_BITS: expected integer in 0..22");
}
if (snowflakeMachineIdBits + snowflakeSequenceBits > 22) {
  throw new Error("Invalid Snowflake bit layout: SNOWFLAKE_MACHINE_ID_BITS + SNOWFLAKE_SEQUENCE_BITS must be <= 22");
}

const CUSTOM_EPOCH = BigInt(snowflakeCustomEpoch);
const MACHINE_ID_BITS = BigInt(snowflakeMachineIdBits);
const SEQUENCE_BITS = BigInt(snowflakeSequenceBits);
const MAX_MACHINE_ID = (1n << MACHINE_ID_BITS) - 1n;
const MAX_SEQUENCE = (1n << SEQUENCE_BITS) - 1n;
const TIMESTAMP_SHIFT = MACHINE_ID_BITS + SEQUENCE_BITS;
const MAX_CLOCK_DRIFT_MS = 5n;

class Snowflake {
  private machineId: bigint;
  private sequence: bigint = 0n;
  private lastTimestamp: bigint = -1n;

  constructor(machineId: number) {
    const id = BigInt(machineId);
    if (id < 0n || id > MAX_MACHINE_ID) {
      throw new Error(`Invalid SNOWFLAKE_MACHINE_ID: expected 0..${MAX_MACHINE_ID.toString()}`);
    }
    this.machineId = id;
  }

  private currentTimestamp(): bigint {
    return BigInt(Date.now()) - CUSTOM_EPOCH;
  }

  nextId(): bigint {
    let timestamp = this.currentTimestamp();
    if (timestamp < this.lastTimestamp) {
      const drift = this.lastTimestamp - timestamp;
      if (drift <= MAX_CLOCK_DRIFT_MS) {
        while (timestamp < this.lastTimestamp) {
          timestamp = this.currentTimestamp();
        }
      } else {
        throw new Error(`Clock moved backwards by ${drift.toString()}ms`);
      }
    }

    if (timestamp === this.lastTimestamp) {
      this.sequence = (this.sequence + 1n) & MAX_SEQUENCE;
      if (this.sequence === 0n) {
        while (timestamp <= this.lastTimestamp) {
          timestamp = this.currentTimestamp();
        }
      }
    } else {
      this.sequence = 0n;
    }

    this.lastTimestamp = timestamp;
    return (timestamp << TIMESTAMP_SHIFT) | (this.machineId << SEQUENCE_BITS) | this.sequence;
  }
}

const snowflake = new Snowflake(snowflakeMachineId);

export const generateSnowflakeId = (): bigint => snowflake.nextId();
