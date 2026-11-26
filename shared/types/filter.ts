import type { Person } from './person'

export interface Filter {
    searchTerm: string;
    selectedPersons: Person[];
    start_year: number | null;
    end_year: number | null;
    publication_type: number[];
    department_id: string[];
    faculty_id: number | null;
    serie_id: number[];
    project_id: number[];
    person_id: number[];
    ref_value: 'ISREF' | null;
    isOa: boolean;
    only_artistic: boolean;
    sortBy?: 'year' | 'title' | 'publication_type_id';

}
