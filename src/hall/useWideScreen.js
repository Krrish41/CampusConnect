import { useSyncExternalStore } from 'react';

const wide = matchMedia('(min-width: 1000px)');
const subscribe = (tell) => {
  wide.addEventListener('change', tell);
  return () => wide.removeEventListener('change', tell);
};

// Wide screens have the text beside the hall, narrow ones below it.
export const useWideScreen = () => useSyncExternalStore(subscribe, () => wide.matches);
