type Props = {
    value: string;
    onChange: (value: string) => void;
};

export function SearchBar({ value, onChange }: Props) {
    return (
        <input
            type="search"
            className="recherche"
            placeholder="Rechercher un film"
            aria-label="Rechercher un film"
            value={value}
            onChange={(event) => onChange(event.target.value)}
        />
    );
}