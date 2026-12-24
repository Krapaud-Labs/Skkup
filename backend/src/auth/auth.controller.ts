import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Delete,
  Patch,
  Get,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { PostAuthThrottlerGuard } from '../common/throttler.guards';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import {
  nomCookieSession,
  optionsCookieSession,
  optionsPoseCookieSession,
} from './cookie-session';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard';
import { ChangePasswordDto } from './dto/change-password.dto';
import { PasswordResetRequestDto } from './dto/password-reset-request.dto';
import { PasswordResetConfirmDto } from './dto/password-reset-confirm.dto';
import { EmailVerificationConfirmDto } from './dto/email-verification-confirm.dto';
import { EmailChangeRequestDto } from './dto/email-change-request.dto';
import { EmailChangeConfirmDto } from './dto/email-change-confirm.dto';

interface RequeteAuthentifiee extends Request {
  user: { userId: string; email: string; sessionId: string };
}

interface RequeteSession extends Request {
  user?: { userId: string; email: string; sessionId: string };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Décrit la session sans renvoyer 401 pour une visite anonyme.
   * Les en-têtes de navigation peuvent donc rester propres côté navigateur
   * tout en affichant le bon état lorsqu'un cookie existe.
   */
  @Get('session')
  @UseGuards(OptionalJwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  session(@Req() req: RequeteSession) {
    return this.authService.session(req.user?.userId);
  }

  @Post('register')
  @UseGuards(PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { accessToken, pseudo, codeParrainage, emailVerificationSent } =
      await this.authService.register(dto);
    this.poserCookieSession(response, accessToken);
    return { pseudo, codeParrainage, emailVerificationSent };
  }

  @Get('referral-code')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async codeParrainage(@Req() req: RequeteAuthentifiee) {
    return {
      codeParrainage: await this.authService.obtenirCodeParrainage(
        req.user.userId,
      ),
    };
  }

  @Post('login')
  @UseGuards(PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { accessToken, pseudo } = await this.authService.login(dto);
    this.poserCookieSession(response, accessToken);
    return { pseudo };
  }

  @Post('password-reset/request')
  @UseGuards(PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  async demanderReinitialisation(@Body() dto: PasswordResetRequestDto) {
    await this.authService.demanderReinitialisationMotDePasse(dto.email);
    return {
      message:
        'Si un compte correspond à cette adresse, la demande sera traitée.',
    };
  }

  @Post('password-reset/confirm')
  @UseGuards(PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirmerReinitialisation(
    @Body() dto: PasswordResetConfirmDto,
  ): Promise<void> {
    await this.authService.confirmerReinitialisationMotDePasse(
      dto.token,
      dto.nouveauMotDePasse,
    );
  }

  @Post('email-verification/confirm')
  @UseGuards(PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirmerAdresseEmail(
    @Body() dto: EmailVerificationConfirmDto,
  ): Promise<void> {
    await this.authService.confirmerAdresseEmail(dto.token);
  }

  @Post('email-verification/resend')
  @UseGuards(JwtAuthGuard, PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  async renvoyerVerification(@Req() req: RequeteAuthentifiee) {
    const emailSent = await this.authService.renvoyerVerificationEmail(
      req.user.userId,
    );
    return { message: 'La demande a été traitée.', emailSent };
  }

  @Post('email-change/request')
  @UseGuards(JwtAuthGuard, PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.ACCEPTED)
  async demanderChangementEmail(
    @Req() req: RequeteAuthentifiee,
    @Body() dto: EmailChangeRequestDto,
  ) {
    await this.authService.demanderChangementEmail(
      req.user.userId,
      dto.newEmail,
      dto.currentPassword,
    );
    return {
      message: 'Un lien de confirmation a été envoyé à la nouvelle adresse.',
    };
  }

  @Post('email-change/confirm')
  @UseGuards(PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirmerChangementEmail(
    @Body() dto: EmailChangeConfirmDto,
  ): Promise<void> {
    await this.authService.confirmerChangementEmail(dto.token);
  }

  @Post('email-change/resend')
  @UseGuards(JwtAuthGuard, PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async renvoyerChangementEmail(
    @Req() req: RequeteAuthentifiee,
  ): Promise<void> {
    await this.authService.renvoyerChangementEmail(req.user.userId);
  }

  @Delete('email-change/cancel')
  @UseGuards(JwtAuthGuard, PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async annulerChangementEmail(@Req() req: RequeteAuthentifiee): Promise<void> {
    await this.authService.annulerChangementEmail(req.user.userId);
  }

  /** Le changement invalide la session courante et les appareils associés. */
  @Patch('password')
  @UseGuards(JwtAuthGuard, PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async changerMotDePasse(
    @Req() req: RequeteAuthentifiee,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.changerMotDePasse(req.user.userId, dto);
    response.clearCookie(nomCookieSession(), optionsCookieSession());
  }

  @Delete('account')
  @UseGuards(JwtAuthGuard, PostAuthThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60 * 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async supprimerCompte(
    @Req() req: RequeteAuthentifiee,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.supprimerCompteViewer(req.user.userId);
    response.clearCookie(nomCookieSession(), optionsCookieSession());
  }

  /**
   * Un cookie `httpOnly` ne peut pas être effacé par le JavaScript du
   * frontend : la déconnexion passe obligatoirement par le serveur.
   *
   * Volontairement non gardé par `JwtAuthGuard` : un jeton expiré ou
   * corrompu répondrait 401 et laisserait l'utilisateur avec un cookie
   * qu'il ne peut plus effacer. La déconnexion doit toujours aboutir.
   */
  @Post('logout')
  @UseGuards(OptionalJwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: RequeteSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    try {
      if (req.user) {
        await this.authService.deconnecter(req.user.userId, req.user.sessionId);
      }
    } finally {
      // Les attributs de portée doivent être identiques à ceux de la pose,
      // sinon le navigateur ignore la suppression sans la moindre erreur.
      // Le cookie est toujours effacé, même sans session valide.
      response.clearCookie(nomCookieSession(), optionsCookieSession());
    }
  }

  private poserCookieSession(response: Response, accessToken: string): void {
    response.cookie(
      nomCookieSession(),
      accessToken,
      optionsPoseCookieSession(),
    );
  }
}
