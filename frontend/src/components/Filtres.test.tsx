import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Filtres } from './Filtres.tsx';

// <Filtres tri={tri} onTriChange={...} filtre={filtre} onFiltreChange={...} />
//   Deux menus déroulants à côté de la recherche :
//   - « Trier par » : les choix de TRIS (lib/tri.ts)
//   - « Afficher »  : les choix de FILTRES
//   Changer un menu appelle onTriChange / onFiltreChange avec la nouvelle valeur.

function afficher(tri = 'ajout' as const, filtre = 'tous' as const) {
    const onTriChange = vi.fn();
    const onFiltreChange = vi.fn();
    render(<Filtres tri={tri} onTriChange={onTriChange} filtre={filtre} onFiltreChange={onFiltreChange} />);
    return { onTriChange, onFiltreChange };
}

describe('Filtres', () => {
    test('affiche les deux menus avec les choix actuels', () => {
        afficher();

        expect(screen.getByRole('combobox', { name: 'Trier par' })).toHaveValue('ajout');
        expect(screen.getByRole('combobox', { name: 'Afficher' })).toHaveValue('tous');
    });

    test('changer le tri appelle onTriChange', () => {
        const { onTriChange } = afficher();

        fireEvent.change(screen.getByRole('combobox', { name: 'Trier par' }), { target: { value: 'titre' } });

        expect(onTriChange).toHaveBeenCalledWith('titre');
    });

    test('changer le filtre appelle onFiltreChange', () => {
        const { onFiltreChange } = afficher();

        fireEvent.change(screen.getByRole('combobox', { name: 'Afficher' }), { target: { value: 'non-vus' } });

        expect(onFiltreChange).toHaveBeenCalledWith('non-vus');
    });
});
