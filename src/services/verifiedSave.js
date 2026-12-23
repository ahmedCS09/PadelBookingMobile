const CHECK_ATTEMPTS = 3;
const CHECK_DELAY_MS = 2000;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Asks the server whether a save went through; false if it cannot tell. */
export const checkSaved = async wasSaved => {
  try {
    return Boolean(await wasSaved());
  } catch {
    return false;
  }
};

/**
 * Sends a request that must not be repeated blindly. The server can save the
 * data and still never reply, so when no response arrives, look the record up
 * before reporting a failure.
 */
export const saveAndVerify = async (send, wasSaved) => {
  try {
    await send();
  } catch (error) {
    if (error?.response) {
      throw error; // The server replied, so this is a real rejection.
    }
    for (let attempt = 0; attempt < CHECK_ATTEMPTS; attempt += 1) {
      if (attempt > 0) {
        await wait(CHECK_DELAY_MS);
      }
      if (await checkSaved(wasSaved)) {
        return;
      }
    }
    throw new Error(
      'The server did not reply, so we could not confirm this went through. Check your history or with the venue before trying again.',
    );
  }
};
