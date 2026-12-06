export function validateRequiredFields(
    body: Record<string, unknown>,
    fields: readonly string[]
): string | null {
    for (const field of fields) {
        const value = body[field];

        if (value === undefined || value === null) {
            return `Field '${field}' is required`;
        }

        if (typeof value !== 'string') {
            return `Field '${field}' must be a string`;
        }

        if (!value.trim()) {
            return `Field '${field}' is required`;
        }
    }

    return null;
}

export function validateUsername(username: string) {
    const trimmedUsername = username.trim();
    const usernameRegex = /^[a-zA-Z0-9._-]{3,15}$/;

    if (!usernameRegex.test(trimmedUsername)) {
        return 'Username must be between 3 and 15 characters long and contain only letters, numbers, underscores, hyphens, or periods.';
    }

    return null;
}

export function validateEmail(email: string) {
    const trimmedEmail = email.trim();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    if (!emailRegex.test(trimmedEmail)) {
        return 'Please enter a valid email address.';
    }

    return null;
}

export function validatePassword(password: string) {
    const hasLowercase = /[a-z]/.test(password);
    const hasUppercase = /[A-Z]/.test(password);
    const hasDigit = /[0-9]/.test(password);

    if (Array.from(password).length < 8 || !hasLowercase || !hasUppercase || !hasDigit) {
        return 'Password must include at least 8 characters, one uppercase letter, one lowercase letter, and one digit.';
    }

    return null;
}
