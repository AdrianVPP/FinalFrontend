import { Component, inject, signal } from '@angular/core'; // <-- Agregado 'signal' aquí
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, LoginRequest } from '@core/auth/auth.service'; // Ajusta la ruta si es necesario

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage {
  private authService = inject(AuthService);
  private router = inject(Router);
  private fb = inject(FormBuilder);

  // Definimos el formulario reactivo
  form: FormGroup = this.fb.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  // Signals para el estado de la UI
  // Nota: TypeScript a veces infiere el tipo, pero si te da error, déjalo así:
  loading = signal<boolean>(false);
  error = signal<string | null>(null);

  submit(): void {
    if (this.form.invalid) return;

    this.loading.set(true);
    this.error.set(null);

    const credentials: LoginRequest = {
      username: this.form.value.username,
      password: this.form.value.password,
    };

    this.authService.login(credentials).subscribe({
      next: () => {
        this.loading.set(false);
        // Redirige a tu pantalla principal tras el login exitoso
        this.router.navigate(['/grupos']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set('Usuario o contraseña incorrectos');
        console.error(err);
      },
    });
  }
}
