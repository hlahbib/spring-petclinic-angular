import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { OwnerDetailComponent } from './owner-detail.component';
import { OwnerService } from '../owner.service';
import { Owner } from '../owner';
import { Pet } from '../../pets/pet';
import { PetService } from '../../pets/pet.service';
import { VisitService } from '../../visits/visit.service';
import { RouterStub } from '../../testing/router-stubs';

function pet(id: number, name: string | null | undefined): Pet {
    return { id, name, birthDate: '2010-01-01', visits: [] } as unknown as Pet;
}

function ownerWith(pets: Pet[]): Owner {
    return {
        id: 10,
        firstName: 'James',
        lastName: 'Franklin',
        address: '110 W. Liberty St.',
        city: 'Madison',
        telephone: '6085551023',
        pets
    };
}

const lucky = pet(1, 'Lucky');
const snoopy = pet(2, 'Snoopy');
const lucien = pet(3, 'lucien');

describe('OwnerDetailComponent pet filter', () => {
    let fixture: ComponentFixture<OwnerDetailComponent>;
    let ownerResponse: Observable<Owner>;
    let ownerRequests: number;

    const ownerService = {
        getOwnerById: vi.fn(() => {
            ownerRequests++;
            return ownerResponse;
        })
    };

    const filterInputs = (): HTMLInputElement[] =>
        Array.from(fixture.nativeElement.querySelectorAll('input') as NodeListOf<HTMLInputElement>);

    const shownPetNames = (): string[] =>
        Array.from(fixture.nativeElement.querySelectorAll('app-pet-list') as NodeListOf<HTMLElement>)
            .map(el => el.querySelector('td')?.textContent?.trim() ?? '');

    const pageText = (): string => fixture.nativeElement.textContent;

    async function typeFilter(value: string): Promise<void> {
        const inputs = filterInputs();
        expect(inputs.length, 'the owner detail screen must expose a filter input').toBeGreaterThan(0);
        const input = inputs[0];
        input.value = value;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    }

    beforeEach(async () => {
        ownerRequests = 0;
        ownerService.getOwnerById.mockClear();
        ownerResponse = of(ownerWith([lucky, snoopy, lucien]));

        await TestBed.configureTestingModule({
            imports: [OwnerDetailComponent],
            providers: [
                provideRouter([]),
                { provide: OwnerService, useValue: ownerService },
                { provide: Router, useClass: RouterStub },
                { provide: PetService, useValue: { deletePet: vi.fn() } },
                { provide: VisitService, useValue: { deleteVisit: vi.fn() } }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(OwnerDetailComponent);
        fixture.componentRef.setInput('id', 10);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    });

    it('reduces the displayed pets to those whose name contains the typed text', async () => {
        expect(shownPetNames()).toEqual(['Lucky', 'Snoopy', 'lucien']);

        await typeFilter('luc');

        expect(shownPetNames()).toEqual(['Lucky', 'lucien']);
    });

    it('ignores the case and the surrounding whitespace of the typed text', async () => {
        await typeFilter('LUC');
        expect(shownPetNames()).toEqual(['Lucky', 'lucien']);

        await typeFilter('  Luc  ');
        expect(shownPetNames()).toEqual(['Lucky', 'lucien']);

        await typeFilter('SNOOP');
        expect(shownPetNames()).toEqual(['Snoopy']);
    });

    it('shows every pet and no no-result message for an empty or blank filter', async () => {
        await typeFilter('luc');
        expect(shownPetNames()).toEqual(['Lucky', 'lucien']);

        await typeFilter('');
        expect(shownPetNames()).toEqual(['Lucky', 'Snoopy', 'lucien']);
        expect(pageText()).not.toContain('Aucun résultat');

        await typeFilter('    ');
        expect(shownPetNames()).toEqual(['Lucky', 'Snoopy', 'lucien']);
        expect(pageText()).not.toContain('Aucun résultat');
    });

    it('shows the no-result message alone when no pet matches a non empty filter', async () => {
        await typeFilter('zzz');

        expect(shownPetNames()).toEqual([]);
        expect(pageText()).toContain('Aucun résultat');
        // the owner does have pets: the empty-owner message must not mask the search result
        expect(pageText()).not.toContain('This owner has no pets yet.');
    });

    it('keeps the no-pets message and never shows the no-result message for an owner without pets', async () => {
        ownerResponse = of(ownerWith([]));
        fixture = TestBed.createComponent(OwnerDetailComponent);
        fixture.componentRef.setInput('id', 10);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(pageText()).toContain('This owner has no pets yet.');
        expect(pageText()).not.toContain('Aucun résultat');

        await typeFilter('luc');

        expect(pageText()).toContain('This owner has no pets yet.');
        expect(pageText()).not.toContain('Aucun résultat');
        expect(shownPetNames()).toEqual([]);
    });

    it('treats a pet without a name as never matching the filter', async () => {
        ownerResponse = of(ownerWith([lucky, pet(4, undefined), pet(5, null)]));
        fixture = TestBed.createComponent(OwnerDetailComponent);
        fixture.componentRef.setInput('id', 10);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        await typeFilter('luc');

        expect(shownPetNames()).toEqual(['Lucky']);
        expect(pageText()).not.toContain('Aucun résultat');
    });

    it('keeps the load error visible without showing the no-result message', async () => {
        ownerResponse = throwError(() => 'server returned code 500');
        fixture = TestBed.createComponent(OwnerDetailComponent);
        fixture.componentRef.setInput('id', 10);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(pageText()).toContain('server returned code 500');
        expect(pageText()).not.toContain('Aucun résultat');

        await typeFilter('zzz');

        expect(pageText()).not.toContain('Aucun résultat');
    });

    it('does not request the owner again while the filter is typed', async () => {
        const requestsAfterLoad = ownerRequests;
        expect(requestsAfterLoad).toBeGreaterThan(0);

        await typeFilter('luc');
        await typeFilter('LUC ');
        await typeFilter('zzz');
        await typeFilter('');

        expect(ownerRequests).toBe(requestsAfterLoad);
        expect(shownPetNames()).toEqual(['Lucky', 'Snoopy', 'lucien']);
    });
});
