interface AccountResponse {
    username: string;
}

interface ProgressLevel {
    level: string;
    guessed_count: number | string | null;
    total_count: number | string | null;
}

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const res = await fetch('/api/account', {
            credentials: 'include',
        });

        if (res.status === 401) {
            window.location.href = '/login';
            return;
        }

        if (!res.ok) {
            throw new Error('Failed to load account!');
        }

        const data = (await res.json()) as AccountResponse;

        const accountContainer = document.getElementById('account-container');
        const signOutText = document.getElementById('sign-out-text');

        setTimeout(() => {
            requestAnimationFrame(() => {
                accountContainer?.classList.add('visible');
                signOutText?.classList.add('visible');
            });
        }, 300);

        const userDisplay = document.getElementById('user-display');
        if (userDisplay) userDisplay.textContent = data.username;

        const levelData = await getProgress();
        setLevelCount(levelData);

        const totalDisplay = document.getElementById('total-stat-display');
        if (totalDisplay) {
            totalDisplay.textContent = `${totalGuessed_count}/${total_count}`;
        }

        signOutText?.addEventListener('click', async () => {
            await fetch('/api/logout', {
                method: 'POST',
                credentials: 'include',
            });
            window.location.href = '/login';
        });
    } catch (err) {
        console.error('Account load error:', err);
        showStatus(err instanceof Error ? err.message : 'Failed to load account!', 'error');
    }
});

let total_count = 0;
let totalGuessed_count = 0;

async function getProgress(): Promise<ProgressLevel[]> {
    try {
        const res = await fetch('/api/progress', {
            credentials: 'include',
        });

        if (res.status === 401) {
            window.location.href = '/login';
            return [];
        }

        if (!res.ok) {
            showStatus('Failed to fetch progress.', 'error');
            return [];
        }

        return (await res.json()) as ProgressLevel[];
    } catch (err) {
        console.error('Progress fetch error:', err);
        showStatus('Unable to load progress right now.', 'error');
        return [];
    }
}

function setLevelCount(data: ProgressLevel[]): void {
    total_count = 0;
    totalGuessed_count = 0;

    data.forEach((levelObj) => {
        const level = levelObj.level;
        const guessed = Number(levelObj.guessed_count || 0);
        const total = Number(levelObj.total_count || 0);

        if (Number.isNaN(total)) return;

        total_count += total;
        totalGuessed_count += guessed;

        const countElement = document.getElementById(`stat-${level.toLowerCase()}`);
        if (countElement) {
            countElement.textContent = `${guessed}/${total}`;
        }
    });
}

function showStatus(message: string, variant: 'success' | 'error'): void {
    window.AppModal?.show({
        title: variant === 'success' ? 'Success' : 'Error',
        message,
        variant,
    });
}

export {};
