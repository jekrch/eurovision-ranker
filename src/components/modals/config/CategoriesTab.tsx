import { faLayerGroup, faPlus, faTrash, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import React, { useState } from 'react';

import { useAppDispatch, useAppSelector } from '../../../hooks/stateHooks';
import { setShowComparison } from '../../../redux/rootSlice';
import { AppDispatch, AppState } from '../../../redux/store';
import {
  deleteCategory,
  isValidCategoryName,
  saveCategories,
} from '../../../utilities/CategoryUtil';
import { Button } from '../../Button';
import Checkbox from '../../Checkbox';
import TooltipHelp from '../../TooltipHelp';
import { dangerBtn } from './cloud/styles';
import SettingsSection, { settingsFieldLabel, settingsIntro } from './SettingsSection';

const CategoriesTab: React.FC = () => {
  const dispatch: AppDispatch = useAppDispatch();
  const categories = useAppSelector((state: AppState) => state.root.categories);
  const activeCategory = useAppSelector((state: AppState) => state.root.activeCategory);
  const [newCategoryName, setNewCategoryName] = useState('');
  const showComparison = useAppSelector((state: AppState) => state.root.showComparison);

  const addCategory = () => {
    if (newCategoryName.trim() !== '') {
      if (!isValidCategoryName(newCategoryName, categories)) {
        return;
      }
      const updatedCategories = [...categories, { name: newCategoryName, weight: 5 }];
      setNewCategoryName('');
      saveCategories(updatedCategories, dispatch, categories, activeCategory);
    }
  };

  const updateCategoryName = (index: number, name: string) => {
    if (!isValidCategoryName(name, categories)) {
      return;
    }
    const updatedCategories = [...categories];
    updatedCategories[index] = { ...categories[index], name: name };
    saveCategories(updatedCategories, dispatch, categories, activeCategory);
  };

  const updateCategoryWeight = (index: number, weight: number) => {
    const updatedCategories = [...categories];
    updatedCategories[index] = { ...updatedCategories[index], weight: weight };
    saveCategories(updatedCategories, dispatch, categories, activeCategory);
  };

  /**
   * Handle check even on show category comparison checkbox
   * @param checked
   */
  const onShowComparisonChange = (checked: boolean) => {
    dispatch(setShowComparison(checked === true));
  };

  const inputClass =
    'min-w-0 rounded-md border border-white/5 bg-(--er-surface-primary) px-2.5 py-1.5 text-sm text-(--er-text-primary) placeholder-(--er-text-subtle) transition-colors focus:outline-hidden focus:ring-2 focus:ring-(--er-button-primary)/40 focus:border-(--er-button-primary)/40';

  return (
    <div className="text-sm space-y-4">
      <p className={settingsIntro}>
        Create categories to build multiple rankings based on different criteria, e.g.{' '}
        <i>Vocals, Dance, Lyrics</i>.
      </p>

      <SettingsSection
        icon={faLayerGroup}
        title="Categories"
        help="Each category has its own ranking. A category's weight sets how much it counts toward the total ranking"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            aria-label="New category name"
            placeholder="Enter category name"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addCategory();
            }}
            className={classNames(inputClass, 'flex-1')}
          />
          <Button variant="primary" size="sm" icon={faPlus} onClick={addCategory}>
            Add
          </Button>
        </div>

        {categories?.length > 0 && (
          <>
            <div className="mt-4 mb-1 flex items-center gap-3 pr-10">
              <span className={classNames(settingsFieldLabel, 'flex-1')}>Name</span>
              <span className={classNames(settingsFieldLabel, 'w-32 shrink-0')}>Weight</span>
            </div>
            <ul className="divide-y divide-white/5">
              {categories.map((category, index) => (
                <li key={index} className="view-item-enter-animation flex items-center gap-3 py-2">
                  <input
                    type="text"
                    aria-label={`Category ${index + 1} name`}
                    value={category.name}
                    onChange={(e) => updateCategoryName(index, e.target.value)}
                    className={classNames(inputClass, 'flex-1')}
                  />
                  <label className="w-32 shrink-0 flex items-center gap-2">
                    <span className="sr-only">{`${category.name} weight`}</span>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="1"
                      value={category.weight}
                      onChange={(e) => updateCategoryWeight(index, parseInt(e.target.value))}
                      className="w-full range accent-(--er-button-primary)"
                    />
                    <span className="w-4 text-right tabular-nums text-(--er-text-secondary)">
                      {category.weight}
                    </span>
                  </label>
                  <button
                    type="button"
                    aria-label={`Delete ${category.name}`}
                    title="Delete category"
                    onClick={() => deleteCategory(index, dispatch, categories, activeCategory)}
                    className="w-7 h-7 shrink-0 grid place-items-center rounded-md text-(--er-text-subtle) transition-colors duration-150 hover:text-red-300 hover:bg-red-500/10"
                  >
                    <FontAwesomeIcon icon={faXmark} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-2">
          <div className="flex items-center -ml-3 -my-1.5">
            <Checkbox
              id="total-checkbox"
              checked={showComparison}
              onChange={(c) => onShowComparisonChange(c)}
              label="Show category comparisons"
            />
            <TooltipHelp content="When viewing a category ranking, also display the contestant's rank in each other category" />
          </div>
          {categories?.length > 0 && (
            <button
              type="button"
              className={classNames(dangerBtn, 'ml-auto whitespace-nowrap')}
              onClick={() => {
                saveCategories([], dispatch, categories, activeCategory);
              }}
            >
              <FontAwesomeIcon icon={faTrash} />
              Clear all
            </button>
          )}
        </div>
      </SettingsSection>
    </div>
  );
};

export default CategoriesTab;
