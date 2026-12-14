import crypto from 'node:crypto';
import { getAdminAuthRecord } from '../db/database.ts';
import {
  issueAdminTokenWithSecret,
  verifyAdminTokenWithSecret,
  verifyPasscodeAgainstRecord,
} from './authCore.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SECRET;
}

export function verifyAdminPasscode(candidate: string): boolean {
  const record = getAdminAuthRecord();
  return verifyPasscodeAgainstRecord(candidate, record);
}

export function issueAdminToken(): string {
  return issueAdminTokenWithSecret(getSessionSecret());
}

export function verifyAdminToken(token: string | undefined): boolean {
  return verifyAdminTokenWithSecret(token, getSessionSecret());
}
