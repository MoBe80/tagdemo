// Tag-Wolke Demo Application
class TagCloudApp {
    constructor() {
        // Daten werden jetzt aus JSON-Dateien geladen
        this.data = [];
        this.currentDataSource = null;
        this.availableDataSources = []; // Wird automatisch geladen

        this.activeTags = new Set();
        this.allTags = [];
        this.filteredResults = [];
        this.currentEditingItem = null;
        this.tagFilter = ''; // Filter für Tag-Wolke
        this.visibleTags = []; // Gefilterte Tags für Anzeige
        this.dynamicTagFilter = false; // Dynamische Tag-Filterung basierend auf Ergebnissen
        
        this.init();
    }

    // Alle einzigartigen Tags aus den Daten extrahieren
    getAllTags() {
        const tagSet = new Set();
        this.data.forEach(item => {
            item.tags.forEach(tag => tagSet.add(tag));
        });
        return Array.from(tagSet);
    }

    // Häufigkeit der Tags berechnen
    getTagFrequency() {
        const frequency = {};
        this.data.forEach(item => {
            item.tags.forEach(tag => {
                frequency[tag] = (frequency[tag] || 0) + 1;
            });
        });
        return frequency;
    }

    // Tags aus aktuellen Ergebnissen extrahieren (für dynamische Filterung)
    getTagsFromCurrentResults() {
        const resultTags = new Set();
        this.filteredResults.forEach(item => {
            item.tags.forEach(tag => resultTags.add(tag));
        });
        return Array.from(resultTags);
    }

    // App initialisieren
    async init() {
        try {
            // Zuerst verfügbare Datenquellen automatisch erkennen
            await this.discoverDataSources();
            
            this.initDataSourceSelector();
            this.renderTagCloud();
            this.renderResults();
            this.renderActiveTags();
            this.setupEventListeners();
            this.initSelect2();
            this.initTagFilter();
            
            // Standard-Datenquelle automatisch laden
            await this.loadDefaultDataSource();
        } catch (error) {
            console.error('Fehler bei der App-Initialisierung:', error);
            this.showErrorMessage('Fehler beim Laden der Anwendung. Bitte versuchen Sie es später erneut.');
        }
    }

    // Verfügbare Datenquellen automatisch erkennen
    async discoverDataSources() {
        try {
            await this.autoDiscoverJsonFiles();
        } catch (error) {
            console.error('Automatische Erkennung fehlgeschlagen:', error);
            // Fallback: Mindestens eine Standardquelle, falls keine gefunden wird
            this.availableDataSources = [
                { file: 'produktentwicklung.json', name: 'produktentwicklung.json' }
            ];
        }
        
        console.log(`${this.availableDataSources.length} Datenquellen gefunden:`, 
                   this.availableDataSources.map(ds => ds.name));
    }

    // Automatische Erkennung aller JSON-Dateien im data/ Verzeichnis
    async autoDiscoverJsonFiles() {
        const discoveredSources = [];
        
        try {
            // Erste Methode: Versuche Directory Listing zu verwenden
            const response = await fetch('data/');
            if (response.ok) {
                const html = await response.text();
                const jsonFiles = this.extractJsonFilesFromDirectoryListing(html);
                if (jsonFiles.length > 0) {
                    console.log('Directory Listing erfolgreich - JSON-Dateien gefunden:', jsonFiles);
                    jsonFiles.forEach(file => {
                        discoveredSources.push({ file, name: file });
                    });
                }
            }
        } catch (error) {
            console.log('Directory Listing nicht verfügbar:', error.message);
        }
        
        // Zweite Methode: Fallback - bekannte Dateien und intelligentes Scanning
        if (discoveredSources.length === 0) {
            console.log('Verwende Fallback-Methode für JSON-Dateien-Erkennung...');
            const fallbackFiles = await this.scanForJsonFilesWithFallback();
            fallbackFiles.forEach(file => {
                if (!discoveredSources.find(ds => ds.file === file)) {
                    discoveredSources.push({ file, name: file });
                }
            });
        }
        
        if (discoveredSources.length === 0) {
            throw new Error('Keine JSON-Dateien gefunden');
        }
        
        // Alphabetisch sortieren für bessere Übersicht
        discoveredSources.sort((a, b) => a.name.localeCompare(b.name));
        
        this.availableDataSources = discoveredSources;
        console.log(`${discoveredSources.length} JSON-Dateien automatisch erkannt:`, 
                   discoveredSources.map(ds => ds.name));
    }

    // Extrahiere JSON-Dateien aus Directory Listing HTML
    extractJsonFilesFromDirectoryListing(html) {
        const jsonFiles = [];
        
        // Verschiedene Directory Listing Formate unterstützen
        const patterns = [
            // Apache/Nginx Standard Directory Listing
            /<a[^>]+href="([^"]+\.json)"[^>]*>/gi,
            // IIS Directory Listing
            /<A[^>]+HREF="([^"]+\.json)"[^>]*>/gi,
            // Andere mögliche Formate
            /href=['"]([^'"]+\.json)['"]/gi
        ];
        
        patterns.forEach(pattern => {
            let match;
            while ((match = pattern.exec(html)) !== null) {
                const fileName = match[1];
                // Nur direkte JSON-Dateien, keine Pfade mit Slashes
                if (!fileName.includes('/') && fileName.endsWith('.json')) {
                    jsonFiles.push(fileName);
                }
            }
        });
        
        // Duplikate entfernen
        return [...new Set(jsonFiles)];
    }

    // Fallback-Methode: Scanne nach häufigen JSON-Dateinamen
    async scanForJsonFilesWithFallback() {
        const commonPatterns = [
            // Bestehende Dateien aus dem Workspace
            'produktentwicklung.json',
            'marketing-kampagnen.json', 
            'technologie-trends.json',
            'unternehmensbereiche.json',
            'projektphasen.json',
            '60945.json',
            'DNV-CG-0339.json',
            'MIL-SRD 461G.json',
            
            // Häufige generische Namen
            'data.json',
            'items.json',
            'content.json'
        ];
        
        const foundFiles = [];
        
        // Parallele Überprüfung für bessere Performance
        const checkPromises = commonPatterns.map(async (file) => {
            try {
                const response = await fetch(`data/${file}`, { method: 'HEAD' });
                if (response.ok) {
                    return file;
                }
            } catch (error) {
                // Datei existiert nicht oder ist nicht erreichbar
                return null;
            }
            return null;
        });
        
        const results = await Promise.all(checkPromises);
        results.forEach(result => {
            if (result) {
                foundFiles.push(result);
            }
        });
        
        return foundFiles;
    }

    // Fehler-Nachricht anzeigen
    showErrorMessage(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'alert alert-warning alert-dismissible fade show mt-3';
        errorDiv.innerHTML = `
            <i class="bi bi-exclamation-triangle"></i> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        const container = document.querySelector('.container');
        container.insertBefore(errorDiv, container.firstChild);
        
        // Nach 10 Sekunden automatisch ausblenden
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.remove();
            }
        }, 10000);
    }

    // Standard-Datenquelle beim Start laden
    async loadDefaultDataSource() {
        if (this.availableDataSources.length > 0) {
            const defaultSource = this.availableDataSources[0];
            const dataSourceSelect = document.getElementById('data-source-select');
            dataSourceSelect.value = defaultSource.file;
            document.getElementById('load-data-source').disabled = false;
            await this.loadDataSource(defaultSource.file);
        }
    }

    // Datenquellen-Auswahl initialisieren
    initDataSourceSelector() {
        const dataSourceSelect = document.getElementById('data-source-select');
        const loadButton = document.getElementById('load-data-source');

        // Bestehende Optionen entfernen (außer der ersten)
        while (dataSourceSelect.children.length > 1) {
            dataSourceSelect.removeChild(dataSourceSelect.lastChild);
        }

        // Verfügbare Datenquellen in Select laden
        this.availableDataSources.forEach(source => {
            const option = document.createElement('option');
            option.value = source.file;
            option.textContent = source.name;
            dataSourceSelect.appendChild(option);
        });

        // Event Listener für Datenquelle laden
        loadButton.addEventListener('click', () => {
            const selectedFile = dataSourceSelect.value;
            if (selectedFile) {
                this.loadDataSource(selectedFile);
            }
        });

        // Button aktivieren/deaktivieren basierend auf Auswahl
        dataSourceSelect.addEventListener('change', () => {
            loadButton.disabled = !dataSourceSelect.value;
        });

        console.log(`Datenquellen-Selector initialisiert mit ${this.availableDataSources.length} Quellen`);
    }

    // JSON-Datenquelle laden
    async loadDataSource(filename) {
        try {
            const response = await fetch(`data/${filename}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const jsonData = await response.json();
            
            // Daten validieren
            if (!Array.isArray(jsonData)) {
                throw new Error('Ungültiges Datenformat: Array erwartet');
            }

            // Daten übernehmen
            this.data = jsonData;
            this.currentDataSource = this.availableDataSources.find(s => s.file === filename);
            
            // UI zurücksetzen und neu aufbauen
            this.activeTags.clear();
            this.allTags = this.getAllTags();
            this.filteredResults = [...this.data];
            this.tagFilter = '';
            this.visibleTags = [...this.allTags];
            this.dynamicTagFilter = false;

            // UI aktualisieren
            this.renderTagCloud();
            this.renderResults();
            this.renderActiveTags();
            this.updateSelect2Options();
            this.updateLabelSuggestions();
            this.updateDataSourceInfo();

            // Tag-Filter zurücksetzen
            document.getElementById('tag-filter').value = '';
            document.querySelector('.tag-filter-input-wrapper').classList.remove('has-content');
            
            // Dynamischen Filter Switch zurücksetzen
            document.getElementById('dynamic-tag-filter').checked = false;

            console.log(`Datenquelle "${this.currentDataSource.name}" erfolgreich geladen (${this.data.length} Einträge)`);

        } catch (error) {
            console.error('Fehler beim Laden der Datenquelle:', error);
            alert(`Fehler beim Laden der Datenquelle: ${error.message}`);
        }
    }

    // Info über aktuelle Datenquelle anzeigen
    updateDataSourceInfo() {
        const infoDiv = document.getElementById('data-source-info');
        const currentSourceSpan = document.getElementById('current-data-source');
        const dataCountSpan = document.getElementById('data-count');

        if (this.currentDataSource && this.data.length > 0) {
            currentSourceSpan.textContent = this.currentDataSource.name;
            dataCountSpan.textContent = this.data.length;
            infoDiv.style.display = 'block';
        } else {
            infoDiv.style.display = 'none';
        }
    }

    // Tag-Filter initialisieren
    initTagFilter() {
        const tagFilterInput = document.getElementById('tag-filter');
        const tagFilterWrapper = document.querySelector('.tag-filter-input-wrapper');
        
        // Initiale Sichtbarkeit des X-Buttons setzen
        if (tagFilterInput.value.length > 0) {
            tagFilterWrapper.classList.add('has-content');
        } else {
            tagFilterWrapper.classList.remove('has-content');
        }
    }

    // Tag-Wolke rendern
    renderTagCloud() {
        const tagCloud = document.getElementById('tag-cloud');
        const frequency = this.getTagFrequency();
        const maxFreq = Math.max(...Object.values(frequency));
        
        tagCloud.innerHTML = '';
        
        // Nur gefilterte Tags anzeigen
        if (this.visibleTags.length === 0) {
            tagCloud.innerHTML = '<div class="text-muted text-center p-4">Keine Tags gefunden für "' + this.tagFilter + '"</div>';
            return;
        }
        
        // Gefilterte Tags shuffeln für bessere Optik, aber Konsistenz bei gleicher Filterung
        const shuffledTags = [...this.visibleTags].sort((a, b) => {
            // Aktive Tags zuerst zeigen
            if (this.activeTags.has(a) && !this.activeTags.has(b)) return -1;
            if (!this.activeTags.has(a) && this.activeTags.has(b)) return 1;
            // Dann alphabetisch
            return a.localeCompare(b);
        });
        
        shuffledTags.forEach(tag => {
            const tagElement = document.createElement('span');
            tagElement.className = 'tag-item';
            tagElement.textContent = tag;
            tagElement.dataset.tag = tag;
            
            // Größe basierend auf Häufigkeit
            const size = Math.ceil((frequency[tag] / maxFreq) * 6);
            tagElement.classList.add(`tag-size-${size}`);
            
            // Aktive Tags markieren
            if (this.activeTags.has(tag)) {
                tagElement.classList.add('active');
            }
            
            tagCloud.appendChild(tagElement);
        });
    }

    // Ergebnisse rendern
    renderResults() {
        const resultsContainer = document.getElementById('results');
        const resultCount = document.getElementById('result-count');
        
        if (this.filteredResults.length === 0) {
            resultsContainer.innerHTML = '<div class="no-results">Keine Ergebnisse gefunden</div>';
            resultCount.textContent = '0';
            return;
        }
        
        resultCount.textContent = this.filteredResults.length;
        
        resultsContainer.innerHTML = '';
        this.filteredResults.forEach(item => {
            const resultElement = this.createResultElement(item);
            resultsContainer.appendChild(resultElement);
        });
    }

    // Einzelnes Ergebnis-Element erstellen
    createResultElement(item) {
        const div = document.createElement('div');
        div.className = 'result-item fade-in';
        div.dataset.itemId = item.id;
        
        // Normale Ansicht
        const normalView = document.createElement('div');
        normalView.className = 'normal-view';
        
        // Header mit Titel und Edit-Button
        const header = document.createElement('div');
        header.className = 'd-flex justify-content-between align-items-center mb-2';
        
        const title = document.createElement('h5');
        title.textContent = item.label;
        title.className = 'mb-0';
        
        const editBtn = document.createElement('button');
        editBtn.className = 'btn btn-sm btn-outline-primary';
        editBtn.innerHTML = '<i class="bi bi-pencil"></i> Bearbeiten';
        editBtn.onclick = () => this.toggleInlineEdit(item.id);
        
        header.appendChild(title);
        header.appendChild(editBtn);
        
        // Tags
        const tagsContainer = document.createElement('div');
        tagsContainer.className = 'result-tags';
        
        item.tags.forEach(tag => {
            const tagSpan = document.createElement('span');
            tagSpan.className = 'result-tag clickable-tag';
            tagSpan.textContent = tag;
            tagSpan.dataset.tag = tag;
            tagSpan.title = `Klicken Sie, um nach "${tag}" zu suchen`;
            
            // Gefundene Tags hervorheben
            if (this.activeTags.has(tag)) {
                tagSpan.classList.add('matched');
            }
            
            // Click-Handler für Tag-Suche
            tagSpan.onclick = (e) => {
                e.stopPropagation(); // Verhindert Event-Bubbling
                if (this.activeTags.has(tag)) {
                    this.removeTagFromSearch(tag);
                } else {
                    this.addTagToSearch(tag);
                }
            };
            
            tagsContainer.appendChild(tagSpan);
        });
        
        normalView.appendChild(header);
        normalView.appendChild(tagsContainer);
        
        // Inline-Bearbeitungsformular (versteckt)
        const editView = this.createInlineEditForm(item);
        
        div.appendChild(normalView);
        div.appendChild(editView);
        
        return div;
    }

    // Tag-Filter anwenden
    applyTagFilter(filterText) {
        this.tagFilter = filterText.toLowerCase();
        
        // Basistags bestimmen: alle Tags oder nur aus aktuellen Ergebnissen
        const baseTags = this.dynamicTagFilter ? this.getTagsFromCurrentResults() : this.allTags;
        
        if (this.tagFilter === '') {
            this.visibleTags = [...baseTags];
        } else {
            this.visibleTags = baseTags.filter(tag => 
                tag.toLowerCase().includes(this.tagFilter)
            );
        }
        
        this.renderTagCloud();
    }

    // Aktive Tags anzeigen
    renderActiveTags() {
        const activeTagsDisplay = document.getElementById('active-tags-display');
        const activeTagsList = document.getElementById('active-tags-list');
        
        if (this.activeTags.size === 0) {
            activeTagsDisplay.style.display = 'none';
            return;
        }
        
        activeTagsDisplay.style.display = 'block';
        activeTagsList.innerHTML = '';
        
        this.activeTags.forEach(tag => {
            const tagElement = document.createElement('span');
            tagElement.className = 'badge bg-primary me-1 mb-1 active-tag-badge';
            tagElement.innerHTML = `${tag} <span class="remove-tag-x" data-tag="${tag}">×</span>`;
            tagElement.title = `Klicken Sie auf × um "${tag}" zu entfernen`;
            
            // Event-Handler für das X
            const removeBtn = tagElement.querySelector('.remove-tag-x');
            removeBtn.onclick = (e) => {
                e.stopPropagation();
                this.removeTagFromSearch(tag);
            };
            
            activeTagsList.appendChild(tagElement);
        });
    }

    // Inline-Bearbeitungsformular erstellen
    createInlineEditForm(item) {
        const editView = document.createElement('div');
        editView.className = 'edit-view';
        editView.style.display = 'none';
        
        const form = document.createElement('form');
        form.className = 'inline-edit-form p-3 bg-light border rounded';
        
        // Label-Eingabe
        const labelGroup = document.createElement('div');
        labelGroup.className = 'mb-3';
        labelGroup.innerHTML = `
            <label class="form-label fw-bold">Label</label>
            <input type="text" class="form-control edit-label-input" value="${item.label}" required>
        `;
        
        // Tags-Eingabe
        const tagsGroup = document.createElement('div');
        tagsGroup.className = 'mb-3';
        tagsGroup.innerHTML = `
            <label class="form-label fw-bold">Tags</label>
            <select class="form-select edit-tags-select" multiple="multiple" required>
            </select>
        `;
        
        // Buttons
        const buttonGroup = document.createElement('div');
        buttonGroup.className = 'd-flex gap-2';
        buttonGroup.innerHTML = `
            <button type="button" class="btn btn-success btn-sm save-edit-btn">
                <i class="bi bi-check-lg"></i> Speichern
            </button>
            <button type="button" class="btn btn-secondary btn-sm cancel-edit-btn">
                <i class="bi bi-x-lg"></i> Abbrechen
            </button>
        `;
        
        form.appendChild(labelGroup);
        form.appendChild(tagsGroup);
        form.appendChild(buttonGroup);
        editView.appendChild(form);
        
        // Event-Handler für Buttons
        const saveBtn = buttonGroup.querySelector('.save-edit-btn');
        const cancelBtn = buttonGroup.querySelector('.cancel-edit-btn');
        
        saveBtn.onclick = () => this.saveInlineEdit(item.id);
        cancelBtn.onclick = () => this.cancelInlineEdit(item.id);
        
        return editView;
    }

    // Suche durchführen
    performSearch() {
        if (this.activeTags.size === 0) {
            this.filteredResults = [...this.data];
        } else {
            this.filteredResults = this.data.filter(item => {
                return Array.from(this.activeTags).every(tag => 
                    item.tags.includes(tag)
                );
            });
        }
        
        this.renderResults();
        
        // Bei dynamischem Filter die Tag-Wolke basierend auf neuen Ergebnissen aktualisieren
        if (this.dynamicTagFilter) {
            this.applyTagFilter(this.tagFilter);
        } else {
            this.renderTagCloud();
        }
    }

    // Tag zur Suche hinzufügen
    addTagToSearch(tag) {
        this.activeTags.add(tag);
        this.renderActiveTags();
        this.performSearch();
    }

    // Tag aus Suche entfernen
    removeTagFromSearch(tag) {
        this.activeTags.delete(tag);
        this.renderActiveTags();
        this.performSearch();
    }

    // Event Listeners einrichten
    setupEventListeners() {
        // Tag-Wolke Klicks
        document.getElementById('tag-cloud').addEventListener('click', (e) => {
            if (e.target.classList.contains('tag-item')) {
                const tag = e.target.dataset.tag;
                if (this.activeTags.has(tag)) {
                    this.removeTagFromSearch(tag);
                } else {
                    this.addTagToSearch(tag);
                }
            }
        });

        // Tag-Filter Eingabe
        const tagFilterInput = document.getElementById('tag-filter');
        const tagFilterWrapper = document.querySelector('.tag-filter-input-wrapper');
        
        tagFilterInput.addEventListener('input', (e) => {
            const value = e.target.value;
            this.applyTagFilter(value);
            
            // X-Button sichtbarkeit basierend auf Inhalt
            if (value.length > 0) {
                tagFilterWrapper.classList.add('has-content');
            } else {
                tagFilterWrapper.classList.remove('has-content');
            }
        });

        // X-Button: Filter und aktive Tags zurücksetzen
        document.getElementById('clear-all').addEventListener('click', () => {
            tagFilterInput.value = '';
            tagFilterWrapper.classList.remove('has-content');
            this.activeTags.clear();
            
            // Dynamischen Filter ebenfalls zurücksetzen
            this.dynamicTagFilter = false;
            document.getElementById('dynamic-tag-filter').checked = false;
            
            this.applyTagFilter('');
            this.renderActiveTags();
            this.performSearch();
        });

        // Tags hinzufügen
        document.getElementById('add-tags').addEventListener('click', () => {
            this.addTagsToLabel();
        });

        // Dynamischer Tag-Filter Switch
        document.getElementById('dynamic-tag-filter').addEventListener('change', (e) => {
            this.dynamicTagFilter = e.target.checked;
            // Tag-Wolke sofort aktualisieren wenn sich der Switch-Zustand ändert
            this.applyTagFilter(this.tagFilter);
        });

    }

    // Select2 initialisieren
    initSelect2() {
        this.updateSelect2Options();
    }



    // Tags zu Label hinzufügen oder neuen Eintrag erstellen
    addTagsToLabel() {
        const labelText = document.getElementById('label-input').value.trim();
        const selectedTags = $('#tag-input').val();
        
        if (!labelText || !selectedTags || selectedTags.length === 0) {
            alert('Bitte geben Sie ein Label und mindestens ein Tag ein.');
            return;
        }
        
        // Prüfen, ob Label bereits existiert
        let existingItem = this.data.find(item => 
            item.label.toLowerCase() === labelText.toLowerCase()
        );
        
        if (existingItem) {
            // Zu bestehendem Eintrag hinzufügen
            selectedTags.forEach(tag => {
                if (!existingItem.tags.includes(tag)) {
                    existingItem.tags.push(tag);
                    if (!this.allTags.includes(tag)) {
                        this.allTags.push(tag);
                    }
                }
            });
            alert(`Tags erfolgreich zu "${existingItem.label}" hinzugefügt!`);
        } else {
            // Neuen Eintrag erstellen
            const newId = Math.max(...this.data.map(item => item.id)) + 1;
            const newItem = {
                id: newId,
                label: labelText,
                tags: [...selectedTags]
            };
            
            // Neue Tags zu allTags hinzufügen
            selectedTags.forEach(tag => {
                if (!this.allTags.includes(tag)) {
                    this.allTags.push(tag);
                }
            });
            
            this.data.push(newItem);
            alert(`Neuer Eintrag "${newItem.label}" erfolgreich erstellt!`);
        }
        
        // UI aktualisieren
        this.renderTagCloud();
        this.renderResults();
        this.updateSelect2Options();
        this.updateLabelSuggestions();
        
        // Felder zurücksetzen
        document.getElementById('label-input').value = '';
        $('#tag-input').val(null).trigger('change');
    }

    // Inline-Bearbeitung umschalten
    toggleInlineEdit(itemId) {
        const resultItem = document.querySelector(`[data-item-id="${itemId}"]`);
        if (!resultItem) return;

        const normalView = resultItem.querySelector('.normal-view');
        const editView = resultItem.querySelector('.edit-view');
        const editTagsSelect = editView.querySelector('.edit-tags-select');

        // Andere offene Bearbeitungen schließen
        this.closeAllInlineEdits();

        // Normale Ansicht verstecken, Edit-Ansicht zeigen
        normalView.style.display = 'none';
        editView.style.display = 'block';

        // Select2 für dieses spezifische Feld initialisieren
        const selectId = `edit-tags-${itemId}`;
        editTagsSelect.id = selectId;

        const item = this.data.find(item => item.id === itemId);
        if (item) {
            $(`#${selectId}`).select2({
                tags: true,
                placeholder: 'Tags auswählen...',
                data: this.allTags.map(tag => ({ id: tag, text: tag })),
                tokenSeparators: [',', ' '],
                selectOnClose: false,
                width: '100%',
                createTag: function (params) {
                    const term = $.trim(params.term);
                    if (term === '') return null;
                    return { id: term, text: term, newTag: true };
                }
            });

            // Tags setzen
            $(`#${selectId}`).val(item.tags).trigger('change');
        }

        // Fokus auf Label-Input setzen
        editView.querySelector('.edit-label-input').focus();
    }

    // Alle Inline-Bearbeitungen schließen
    closeAllInlineEdits() {
        document.querySelectorAll('.result-item').forEach(item => {
            const normalView = item.querySelector('.normal-view');
            const editView = item.querySelector('.edit-view');
            const editTagsSelect = editView.querySelector('.edit-tags-select');

            normalView.style.display = 'block';
            editView.style.display = 'none';

            // Select2 zerstören falls vorhanden
            if (editTagsSelect.id && $(`#${editTagsSelect.id}`).hasClass('select2-hidden-accessible')) {
                $(`#${editTagsSelect.id}`).select2('destroy');
            }
        });
    }

    // Inline-Bearbeitung speichern
    saveInlineEdit(itemId) {
        const resultItem = document.querySelector(`[data-item-id="${itemId}"]`);
        if (!resultItem) return;

        const editView = resultItem.querySelector('.edit-view');
        const labelInput = editView.querySelector('.edit-label-input');
        const editTagsSelect = editView.querySelector('.edit-tags-select');

        const label = labelInput.value.trim();
        const tags = $(`#${editTagsSelect.id}`).val() || [];

        if (!label || tags.length === 0) {
            alert('Bitte füllen Sie alle Felder aus!');
            return;
        }

        // Item finden und aktualisieren
        const item = this.data.find(item => item.id === itemId);
        if (item) {
            item.label = label;
            item.tags = tags;

            // Neue Tags zu allTags hinzufügen
            tags.forEach(tag => {
                if (!this.allTags.includes(tag)) {
                    this.allTags.push(tag);
                }
            });

            // UI aktualisieren
            this.renderTagCloud();
            this.renderResults();
            this.updateSelect2Options();
            this.updateLabelSuggestions();

            alert('Änderungen erfolgreich gespeichert!');
        }
    }

    // Inline-Bearbeitung abbrechen
    cancelInlineEdit(itemId) {
        const resultItem = document.querySelector(`[data-item-id="${itemId}"]`);
        if (!resultItem) return;

        const normalView = resultItem.querySelector('.normal-view');
        const editView = resultItem.querySelector('.edit-view');
        const editTagsSelect = editView.querySelector('.edit-tags-select');

        // Select2 zerstören
        if (editTagsSelect.id && $(`#${editTagsSelect.id}`).hasClass('select2-hidden-accessible')) {
            $(`#${editTagsSelect.id}`).select2('destroy');
        }

        // Ansichten umschalten
        normalView.style.display = 'block';
        editView.style.display = 'none';
    }

    // Select2 Optionen aktualisieren
    updateSelect2Options() {

        // Tag-Input Select2
        $('#tag-input').select2({
            tags: true,
            placeholder: 'Tags eingeben oder auswählen...',
            data: this.allTags.map(tag => ({ id: tag, text: tag })),
            tokenSeparators: [',', ' '],
            selectOnClose: false,
            createTag: function (params) {
                const term = $.trim(params.term);
                if (term === '') {
                    return null;
                }
                return {
                    id: term,
                    text: term,
                    newTag: true
                };
            }
        });

        // Edit-Tags Select2
        $('#edit-tags').select2({
            tags: true,
            placeholder: 'Tags auswählen...',
            data: this.allTags.map(tag => ({ id: tag, text: tag })),
            tokenSeparators: [',', ' '],
            selectOnClose: false,
            createTag: function (params) {
                const term = $.trim(params.term);
                if (term === '') {
                    return null;
                }
                return {
                    id: term,
                    text: term,
                    newTag: true
                };
            }
        });

        // UX-Verbesserungen für alle Select2-Felder
        this.setupSelect2UXEnhancements();
        
        // Label-Input mit Autocomplete
        this.setupLabelAutocomplete();
    }

    // Select2 UX-Verbesserungen einrichten
    setupSelect2UXEnhancements() {
        const select2Fields = ['#tag-input'];
        
        select2Fields.forEach(fieldId => {
            // Texteingabe nach Tag-Auswahl löschen
            $(fieldId).on('select2:select', function (e) {
                setTimeout(() => {
                    $(fieldId).siblings('.select2').find('.select2-search__field').val('');
                }, 50);
            });

            // Backspace-Verhalten für einzelne Tag-Löschung
            $(fieldId).on('select2:open', function() {
                const searchField = $(fieldId).siblings('.select2').find('.select2-search__field');
                
                // Entferne vorherige Event-Handler um Duplikate zu vermeiden
                searchField.off('keydown.tagDeletion');
                
                searchField.on('keydown.tagDeletion', function(e) {
                    if (e.keyCode === 8 && $(this).val() === '') { // Backspace und leeres Feld
                        const currentValues = $(fieldId).val() || [];
                        if (currentValues.length > 0) {
                            // Nur den letzten Tag entfernen
                            const newValues = currentValues.slice(0, -1);
                            $(fieldId).val(newValues).trigger('change');
                            e.preventDefault();
                            e.stopPropagation();
                        }
                    }
                });
            });
        });

        // UX-Verbesserungen für dynamische Inline-Edit Select2 Felder
        this.setupDynamicSelect2UX();
    }

    // UX für dynamisch erstellte Select2 Felder
    setupDynamicSelect2UX() {
        // Event delegation für dynamisch erstellte Select2 Felder
        $(document).on('select2:select', '[id^="edit-tags-"]', function (e) {
            setTimeout(() => {
                $(this).siblings('.select2').find('.select2-search__field').val('');
            }, 50);
        });

        $(document).on('select2:open', '[id^="edit-tags-"]', function() {
            const fieldId = `#${this.id}`;
            const searchField = $(fieldId).siblings('.select2').find('.select2-search__field');
            
            searchField.off('keydown.tagDeletion');
            searchField.on('keydown.tagDeletion', function(e) {
                if (e.keyCode === 8 && $(this).val() === '') {
                    const currentValues = $(fieldId).val() || [];
                    if (currentValues.length > 0) {
                        const newValues = currentValues.slice(0, -1);
                        $(fieldId).val(newValues).trigger('change');
                        e.preventDefault();
                        e.stopPropagation();
                    }
                }
            });
        });
    }

    // Label-Input Autocomplete einrichten
    setupLabelAutocomplete() {
        const labelInput = document.getElementById('label-input');
        const datalistId = 'label-suggestions';
        
        // Datalist für Autocomplete erstellen
        if (!document.getElementById(datalistId)) {
            const datalist = document.createElement('datalist');
            datalist.id = datalistId;
            labelInput.setAttribute('list', datalistId);
            labelInput.parentNode.appendChild(datalist);
        }
        
        this.updateLabelSuggestions();
    }

    // Label-Vorschläge aktualisieren
    updateLabelSuggestions() {
        const datalist = document.getElementById('label-suggestions');
        if (datalist) {
            datalist.innerHTML = '';
            const uniqueLabels = [...new Set(this.data.map(item => item.label))];
            uniqueLabels.forEach(label => {
                const option = document.createElement('option');
                option.value = label;
                datalist.appendChild(option);
            });
        }
    }
}

// App starten wenn DOM geladen ist
document.addEventListener('DOMContentLoaded', () => {
    new TagCloudApp();
});
