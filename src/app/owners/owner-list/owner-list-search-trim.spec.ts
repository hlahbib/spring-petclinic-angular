import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { OwnerListComponent } from './owner-list.component';
import { OwnerAddComponent } from '../owner-add/owner-add.component';
import { OwnerDetailComponent } from '../owner-detail/owner-detail.component';
import { OwnerEditComponent } from '../owner-edit/owner-edit.component';
import { OwnerService } from '../owner.service';
import { Owner } from '../owner';
import { HttpErrorHandler } from '../../error.service';
import { ActivatedRouteStub } from '../../testing/router-stubs';
import { setValue, submitForm } from '../../testing/form-utils';

const franklin: Owner = {
    id: 1,
    firstName: 'George',
    lastName: 'Franklin',
    address: '110 W. Liberty St.',
    city: 'Madison',
    telephone: '6085551023',
    pets: []
};

const davis: Owner = {
    id: 2,
    firstName: 'Gregory',
    lastName: 'Davis',
    address: '220 E. Washington Ave.',
    city: 'Middleton',
    telephone: '6085559999',
    pets: []
};

describe('OwnerListComponent search term', () => {
    let fixture: ComponentFixture<OwnerListComponent>;
    let searchResult: Observable<Owner[]>;
    const searchTerms: string[] = [];
    const ownerService = {
        getOwners: vi.fn(() => of([franklin, davis])),
        searchOwners: vi.fn((lastName: string) => {
            searchTerms.push(lastName);
            return searchResult;
        })
    };

    const ownerFullNames = (): string[] =>
        Array.from(fixture.nativeElement.querySelectorAll('.ownerFullName') as NodeListOf<HTMLElement>)
            .map(cell => cell.textContent.trim());

    const pageText = (): string => fixture.nativeElement.textContent;

    beforeEach(async () => {
        searchTerms.length = 0;
        ownerService.getOwners.mockClear();
        ownerService.searchOwners.mockClear();
        // a tolerant backend answers 'Davis' for 'dav', 'DAV' and ' Davis '
        searchResult = of([davis]);

        await TestBed.configureTestingModule({
            imports: [OwnerListComponent],
            providers: [
                provideRouter([
                    { path: 'owners', component: OwnerListComponent },
                    { path: 'owners/add', component: OwnerAddComponent },
                    { path: 'owners/:id', component: OwnerDetailComponent },
                    { path: 'owners/:id/edit', component: OwnerEditComponent }
                ]),
                { provide: OwnerService, useValue: ownerService },
                { provide: ActivatedRoute, useClass: ActivatedRouteStub }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(OwnerListComponent);
        fixture.detectChanges();
        await fixture.whenStable();
    });

    it('sends the trimmed term to the search endpoint', async () => {
        await setValue(fixture, '#lastName', '  dav  ');
        await submitForm(fixture);

        expect(searchTerms).toEqual(['dav']);
    });

    it('keeps the typed case while trimming the term', async () => {
        await setValue(fixture, '#lastName', ' DAV ');
        await submitForm(fixture);

        expect(searchTerms).toEqual(['DAV']);
    });

    it('strips any amount of surrounding whitespace', async () => {
        await setValue(fixture, '#lastName', '   dav   ');
        await submitForm(fixture);
        expect(searchTerms).toEqual(['dav']);

        await setValue(fixture, '#lastName', '\tDAV\t');
        await submitForm(fixture);
        expect(searchTerms).toEqual(['dav', 'DAV']);
    });

    it('displays the owners returned for the trimmed term', async () => {
        for (const typed of ['dav', 'DAV', ' Davis ']) {
            await setValue(fixture, '#lastName', typed);
            await submitForm(fixture);
            fixture.detectChanges();

            expect(ownerFullNames(), typed).toEqual(['Gregory Davis']);
        }
        expect(searchTerms).toEqual(['dav', 'DAV', 'Davis']);
    });

    it('shows the trimmed term in the no result message', async () => {
        searchResult = throwError(() => new Error('server returned code 404'));
        await setValue(fixture, '#lastName', ' Davis ');
        await submitForm(fixture);
        fixture.detectChanges();

        expect(searchTerms).toEqual(['Davis']);
        expect(ownerFullNames()).toEqual([]);
        expect(pageText()).toContain('No owners with LastName starting with');
        expect(pageText()).toContain('"Davis"');
        expect(pageText()).not.toContain('" Davis "');
    });

    it('treats a whitespace only search like an empty search', async () => {
        searchResult = of([]);
        await setValue(fixture, '#lastName', '   ');
        await submitForm(fixture);
        fixture.detectChanges();

        expect(searchTerms).toEqual([]);
        expect(ownerService.searchOwners).not.toHaveBeenCalled();
        expect(ownerFullNames()).toEqual(['George Franklin', 'Gregory Davis']);
        expect(pageText()).not.toContain('No owners with LastName starting with');
    });

    it('keeps the full list for an empty search', async () => {
        await setValue(fixture, '#lastName', '');
        await submitForm(fixture);
        fixture.detectChanges();

        expect(searchTerms).toEqual([]);
        expect(ownerFullNames()).toEqual(['George Franklin', 'Gregory Davis']);
    });

    it('reloads the search when the same trimmed term is submitted again', async () => {
        await setValue(fixture, '#lastName', ' dav ');
        await submitForm(fixture);
        await setValue(fixture, '#lastName', 'dav');
        await submitForm(fixture);
        fixture.detectChanges();

        expect(searchTerms).toEqual(['dav', 'dav']);
        expect(ownerFullNames()).toEqual(['Gregory Davis']);
    });

    it('keeps the existing behaviour for an already clean term', async () => {
        await setValue(fixture, '#lastName', 'Davis');
        await submitForm(fixture);
        fixture.detectChanges();

        expect(searchTerms).toEqual(['Davis']);
        expect(ownerFullNames()).toEqual(['Gregory Davis']);
    });
});

describe('OwnerService search request', () => {
    let ownerService: OwnerService;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                OwnerService,
                HttpErrorHandler
            ]
        });
        ownerService = TestBed.inject(OwnerService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        http.verify();
    });

    it('keeps the owners route and the lastName query parameter', () => {
        ownerService.searchOwners('Davis').subscribe();

        const req = http.expectOne(ownerService.entityUrl + '?lastName=Davis');
        expect(req.request.method).toBe('GET');
        req.flush([davis]);
    });
});
