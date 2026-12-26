import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {Observable} from 'rxjs';
import {VetService} from './vet.service';
import {Vet} from './vet';
import {HttpErrorHandler} from '../error.service';

type SearchableVetService = VetService & {
	searchVets?: (name: string) => Observable<Vet[]>;
};

describe('VetService - recherche par nom', () => {
	let httpTestingController: HttpTestingController;
	let vetService: SearchableVetService;

	const vets: Vet[] = [
		{id: 1, firstName: 'James', lastName: 'Carter', specialties: []},
		{id: 2, firstName: 'Linda', lastName: 'Jamieson', specialties: []},
	];

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				VetService,
				HttpErrorHandler,
			],
		});
		httpTestingController = TestBed.inject(HttpTestingController);
		vetService = TestBed.inject(VetService) as SearchableVetService;
	});

	afterEach(() => {
		httpTestingController.verify();
	});

	function search(term: string): Observable<Vet[]> {
		expect(typeof vetService.searchVets, 'VetService doit exposer searchVets').toBe('function');
		return vetService.searchVets!(term);
	}

	it('getVets appelle la liste sans parametre name (non-regression)', () => {
		let actual: Vet[] | undefined;
		vetService.getVets().subscribe(result => (actual = result));

		const req = httpTestingController.expectOne(r => r.url === vetService.entityUrl);
		expect(req.request.method).toBe('GET');
		expect(req.request.params.has('name')).toBe(false);
		expect(req.request.urlWithParams).toBe(vetService.entityUrl);
		req.flush(vets);

		expect(actual).toEqual(vets);
	});

	it('searchVets transmet name=jam et renvoie la liste de l API telle quelle', () => {
		const response: Vet[] = [{id: 3, firstName: 'Alice', lastName: 'Martin', specialties: []}];
		let actual: Vet[] | undefined;
		search('jam').subscribe(result => (actual = result));

		const req = httpTestingController.expectOne(
			r => r.url === vetService.entityUrl && r.params.get('name') === 'jam'
		);
		expect(req.request.method).toBe('GET');
		req.flush(response);

		expect(actual).toEqual(response);
	});

	it('searchVets conserve la casse mixte et retire les espaces autour', () => {
		search('  JaM  ').subscribe();

		const req = httpTestingController.expectOne(
			r => r.url === vetService.entityUrl && r.params.get('name') === 'JaM'
		);
		expect(req.request.params.get('name')).toBe('JaM');
		req.flush(vets);
	});

	it('searchVets avec une valeur vide ou blanche appelle l URL sans parametre name', () => {
		search('').subscribe();
		const reqEmpty = httpTestingController.expectOne(
			r => r.url === vetService.entityUrl && r.params.keys().length === 0
		);
		expect(reqEmpty.request.urlWithParams).toBe(vetService.entityUrl);
		reqEmpty.flush(vets);

		search('   ').subscribe();
		const reqBlank = httpTestingController.expectOne(
			r => r.url === vetService.entityUrl && r.params.keys().length === 0
		);
		expect(reqBlank.request.urlWithParams).toBe(vetService.entityUrl);
		reqBlank.flush(vets);
	});
});
