import {ComponentFixture, TestBed} from '@angular/core/testing';
import {CUSTOM_ELEMENTS_SCHEMA} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, Router} from '@angular/router';
import {of} from 'rxjs';
import {VetListComponent} from './vet-list.component';
import {VetService} from '../vet.service';
import {Vet} from '../vet';
import {ActivatedRouteStub, RouterStub} from '../../testing/router-stubs';

describe('VetListComponent - filtre par nom', () => {
	let fixture: ComponentFixture<VetListComponent>;
	let vetService: {
		getVets: ReturnType<typeof vi.fn>;
		searchVets: ReturnType<typeof vi.fn>;
	};

	const allVets: Vet[] = [
		{id: 1, firstName: 'George', lastName: 'Franklin', specialties: []},
		{id: 2, firstName: 'Linda', lastName: 'Douglas', specialties: []},
	];

	beforeEach(async () => {
		vetService = {
			getVets: vi.fn().mockReturnValue(of(allVets)),
			searchVets: vi.fn().mockReturnValue(of(allVets)),
		};
		await TestBed.configureTestingModule({
			schemas: [CUSTOM_ELEMENTS_SCHEMA],
			imports: [FormsModule, VetListComponent],
			providers: [
				{provide: VetService, useValue: vetService},
				{provide: Router, useClass: RouterStub},
				{provide: ActivatedRoute, useClass: ActivatedRouteStub},
			],
		}).compileComponents();
	});

	async function settle(): Promise<void> {
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
		await fixture.whenStable();
	}

	async function submitSearch(term: string): Promise<void> {
		const input = fixture.nativeElement.querySelector('input') as HTMLInputElement | null;
		expect(input, 'un champ de saisie doit etre present').not.toBeNull();
		const form = input!.closest('form');
		expect(form, 'le champ de saisie doit etre dans un formulaire').not.toBeNull();
		input!.value = term;
		input!.dispatchEvent(new Event('input'));
		await fixture.whenStable();
		form!.dispatchEvent(new Event('submit'));
		await settle();
	}

	function pageText(): string {
		return fixture.nativeElement.textContent ?? '';
	}

	it('sans interaction, affiche la liste complete via getVets sans recherche', async () => {
		fixture = TestBed.createComponent(VetListComponent);
		await settle();

		expect(vetService.getVets).toHaveBeenCalled();
		expect(vetService.searchVets).not.toHaveBeenCalled();
		expect(pageText()).toContain('George Franklin');
		expect(pageText()).toContain('Linda Douglas');
		expect(pageText()).not.toMatch(/aucun vétérinaire ne correspond/i);
	});

	it('saisir jam soumet la recherche au service et affiche exactement la reponse de l API', async () => {
		const apiResponse: Vet[] = [
			{id: 9, firstName: 'Alice', lastName: 'Martin', specialties: []},
		];
		vetService.searchVets.mockReturnValue(of(apiResponse));
		fixture = TestBed.createComponent(VetListComponent);
		await settle();

		await submitSearch('jam');

		expect(vetService.searchVets).toHaveBeenCalledWith('jam');
		expect(pageText()).toContain('Alice Martin');
		expect(pageText()).not.toContain('George Franklin');
	});

	it('conserve la casse mixte et transmet la saisie nettoyee a searchVets', async () => {
		fixture = TestBed.createComponent(VetListComponent);
		await settle();

		await submitSearch('  JaM  ');

		expect(vetService.searchVets).toHaveBeenCalledWith('JaM');
	});

	it('champ vide ou espaces : rappelle getVets et n appelle pas searchVets', async () => {
		fixture = TestBed.createComponent(VetListComponent);
		await settle();
		expect(vetService.getVets).toHaveBeenCalledTimes(1);

		await submitSearch('   ');

		expect(vetService.getVets).toHaveBeenCalledTimes(2);
		expect(vetService.searchVets).not.toHaveBeenCalled();
		expect(pageText()).toContain('George Franklin');
	});

	it('recherche sans resultat affiche le message puis le masque quand des resultats reviennent', async () => {
		vetService.searchVets.mockReturnValue(of([]));
		fixture = TestBed.createComponent(VetListComponent);
		await settle();

		await submitSearch('zzz');
		expect(pageText()).toMatch(/aucun vétérinaire ne correspond/i);

		vetService.searchVets.mockReturnValue(of([allVets[0]]));
		await submitSearch('Geo');
		expect(pageText()).not.toMatch(/aucun vétérinaire ne correspond/i);
		expect(pageText()).toContain('George Franklin');
	});

	it('liste complete vide : aucun message de recherche sans resultat', async () => {
		vetService.getVets.mockReturnValue(of([]));
		fixture = TestBed.createComponent(VetListComponent);
		await settle();

		expect(pageText()).not.toMatch(/aucun vétérinaire ne correspond/i);
	});
});
