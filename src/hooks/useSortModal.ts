import { useCallback, useState } from 'react';

import { CountryContestant } from '../data/CountryContestant';
import { selectActiveRankedItems } from '../redux/rankingSelectors';
import { useAppSelector } from './stateHooks';

/**
 * Custom hook for managing the sorter modal
 * Provides handlers and state for opening and closing the modal
 */
export const useSorterModal = () => {
  const [isSorterModalOpen, setIsSorterModalOpen] = useState(false);
  const rankedItems = useAppSelector(selectActiveRankedItems);
  const unrankedItems = useAppSelector((state) => state.root.unrankedItems);

  /**
   * Open the sorter modal
   * @param items Optional items to sort, defaults to current ranked items
   */
  const openSorterModal = useCallback((_items?: CountryContestant[]) => {
    setIsSorterModalOpen(true);
  }, []);

  /**
   * Close the sorter modal
   */
  const closeSorterModal = useCallback(() => {
    setIsSorterModalOpen(false);
  }, []);

  /**
   * Returns the items to be sorted
   * - If ranked items exist, sort those
   * - Otherwise, sort unranked items
   */
  const getItemsToSort = useCallback((): CountryContestant[] => {
    if (rankedItems.length > 0) {
      return [...rankedItems];
    }
    // If there are no ranked items, sort from unranked
    // but limit to a reasonable number (e.g., 20) to avoid too many comparisons
    const itemsToSort = [...unrankedItems];
    if (itemsToSort.length > 20) {
      // Take a random subset if there are too many items
      for (let i = 0; i < 20; i++) {
        const j = i + Math.floor(Math.random() * (itemsToSort.length - i));
        [itemsToSort[i], itemsToSort[j]] = [itemsToSort[j]!, itemsToSort[i]!];
      }
      return itemsToSort.slice(0, 20);
    }
    return itemsToSort;
  }, [rankedItems, unrankedItems]);

  return {
    isSorterModalOpen,
    openSorterModal,
    closeSorterModal,
    getItemsToSort,
  };
};

export default useSorterModal;
