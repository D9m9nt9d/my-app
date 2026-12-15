// Tiny in-memory store for passing the picked image to the editor screen
// without going through the router URL (file:// URIs can get mangled in params).
let draftImageUri: string | null = null;

export const setDraftImage = (uri: string | null) => {
  draftImageUri = uri;
};

export const getDraftImage = () => draftImageUri;