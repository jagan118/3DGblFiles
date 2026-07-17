import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { WaterTankComponent } from './components/waterTank';
import { TwoWaterTanksComponent } from './components/2WaterTanks';
import { WaterSimulationComponent } from './components/waterSimulation/waterSimlation';
@Component({
  selector: 'app-root',
  imports: [WaterTankComponent,TwoWaterTanksComponent,WaterSimulationComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
}
