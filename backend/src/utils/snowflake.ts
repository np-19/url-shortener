import {
  snowflakeCustomEpoch,
  snowflakeMachineId,
  snowflakeMachineIdBits,
  snowflakeSequenceBits,
} from "../config/constants.js";

const CUSTOM_EPOCH = BigInt(snowflakeCustomEpoch);
const MACHINE_ID_BITS = BigInt(snowflakeMachineIdBits);
const SEQUENCE_BITS = BigInt(snowflakeSequenceBits);
const MAX_MACHINE_ID = (1n << MACHINE_ID_BITS) - 1n;
const MAX_SEQUENCE = (1n << SEQUENCE_BITS) - 1n;
const TIMESTAMP_SHIFT = MACHINE_ID_BITS + SEQUENCE_BITS;

if (snowflakeCustomEpoch < 0) {
  throw new Error("Invalid SNOWFLAKE_CUSTOM_EPOCH: expected non-negative integer");
}
if (snowflakeSequenceBits < 0 || snowflakeSequenceBits > Number(MAX_SEQUENCE)) {
  throw new Error(`Invalid SNOWFLAKE_SEQUENCE_BITS: expected 0..${MAX_SEQUENCE.toString()}`);
}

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
      throw new Error("Clock moved backwards");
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
