import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SearchBar } from './SearchBar';

// <SearchBar value={value} onChange={onChange} />
//   Champ de recherche (role « searchbox ») nommé « Rechercher un film ».
//   Il affiche `value` et, à chaque frappe, appelle onChange avec le nouveau texte.
//   Il ne garde rien en mémoire lui-même : c'est App qui garde le texte (champ « contrôlé »).

describe('SearchBar', () => {
    test('affiche un champ de recherche nommé « Rechercher un film »', () => {
        render(<SearchBar value="" onChange={vi.fn()} />);

        expect(screen.getByRole('searchbox', { name: 'Rechercher un film' })).toBeInTheDocument();
    });

    test('affiche le texte reçu dans value', () => {
        render(<SearchBar value="coraline" onChange={vi.fn()} />);

        expect(screen.getByRole('searchbox')).toHaveValue('coraline');
    });

    test('appelle onChange avec le nouveau texte à chaque frappe', () => {
        const onChange = vi.fn();
        render(<SearchBar value="" onChange={onChange} />);

        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'cora' } });

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith('cora');
    });
});