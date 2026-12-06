import { describe, expect, it } from 'vitest';
import {
    validateEmail,
    validatePassword,
    validateRequiredFields,
    validateUsername,
} from '../../src/server/utils/fieldValidator.js';

describe('validateRequiredFields', () => {
    it('returns the first missing field', () => {
        expect(validateRequiredFields({ username: 'tester' }, ['username', 'email'])).toBe(
            "Field 'email' is required"
        );
    });

    it('rejects whitespace-only strings', () => {
        expect(validateRequiredFields({ email: '   ' }, ['email'])).toBe(
            "Field 'email' is required"
        );
    });
});

describe('validateUsername', () => {
    it('accepts a username within the allowed format', () => {
        expect(validateUsername('test_user')).toBeNull();
    });

    it('rejects usernames that are too short', () => {
        expect(validateUsername('ab')).not.toBeNull();
    });
});

describe('validateEmail', () => {
    it('accepts a valid email address', () => {
        expect(validateEmail('tester@example.com')).toBeNull();
    });

    it('rejects an invalid email address', () => {
        expect(validateEmail('not-an-email')).not.toBeNull();
    });
});

describe('validatePassword', () => {
    it('accepts a password with the required character classes', () => {
        expect(validatePassword('StrongPass1')).toBeNull();
    });

    it('rejects a password without an uppercase letter', () => {
        expect(validatePassword('strongpass1')).not.toBeNull();
    });
});