import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Mail, Phone, MapPin, Send, Loader2, MessageCircle, Facebook, Instagram } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useState } from "react";
import { SEO } from "@/components/SEO";
import { useRateLimit } from "@/hooks/useRateLimit";
import { contactSchema } from "@/lib/formValidation";

const Contact = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: ""
  });
  const [submitting, setSubmitting] = useState(false);

  // Rate limit: max 3 submissions per 5 minutes
  const { executeWithLimit, remainingAttempts, isAllowed } = useRateLimit({
    maxAttempts: 3,
    windowMs: 5 * 60 * 1000,
    onRateLimitExceeded: () => {
      toast({
        title: "Too many attempts",
        description: "Please wait a few minutes before sending another message.",
        variant: "destructive"
      });
    }
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = contactSchema.safeParse(formData);
    if (!parsed.success) {
      toast({title:"Check your message",description:parsed.error.issues[0]?.message,variant:"destructive"});
      return;
    }
    setSubmitting(true);

    // Get honeypot value (should be empty for real users)
    const honeypotElement = document.querySelector('input[name="website"]') as HTMLInputElement;
    const honeypot = honeypotElement?.value || '';

    const result = await executeWithLimit(async () => {
      // Use edge function for server-side rate limiting and validation
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/submit-contact-message`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...parsed.data,
            honeypot
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        if (data.code === 'RATE_LIMITED') {
          toast({
            title: "Too many attempts",
            description: "Please wait a few minutes before sending another message.",
            variant: "destructive"
          });
          return null;
        }
        throw new Error(data.error || 'Failed to send message');
      }

      toast({
        title: "Message Sent!",
        description: "Thank you for contacting us. We'll get back to you soon."
      });
      
      setFormData({
        name: "",
        email: "",
        phone: "",
        subject: "",
        message: ""
      });

      return true;
    });

    if (result === null) {
      // Rate limited - already handled
    } else if (!result) {
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive"
      });
    }

    setSubmitting(false);
  };

  return (
    <Layout>
      <SEO 
        title="Contact Us" 
        description="Get in touch with Chitraboli. Have questions about our handmade jewellery or want to discuss a custom piece? We'd love to hear from you."
      />
      {/* Header */}
      <section className="py-16 bg-card">
        <div className="container mx-auto px-4 text-center">
          <h1 className="font-display text-4xl md:text-5xl font-light text-foreground mb-4">
            Contact <span className="text-gold">Us</span>
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Have questions or want to discuss a custom piece? We'd love to hear from you.
          </p>
        </div>
      </section>

      {/* Contact Content */}
      <section className="py-12 bg-background">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            {/* Contact Info */}
            <div>
              <h2 className="font-display text-2xl font-semibold text-foreground mb-6">
                Get in Touch
              </h2>
              <p className="text-muted-foreground mb-8 leading-relaxed">
                Whether you have a question about our products, need help with an order, 
                or want to discuss a custom creation, we're here to help.
              </p>

              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Phone className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-medium text-foreground">Phone</h3>
                    <p className="text-muted-foreground">+880 13086 97630</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Mail className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-medium text-foreground">Email</h3>
                    <p className="text-muted-foreground">info.chitraboli@gmail.com</p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <MapPin className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-medium text-foreground">Location</h3>
                    <p className="text-muted-foreground">Dhaka, Bangladesh</p>
                  </div>
                </div>
              </div>

              {/* Social Links */}
              <div className="mt-10">
                <h3 className="font-display text-lg font-medium text-foreground mb-4">
                  Follow Us
                </h3>
                <div className="flex gap-4">
                  <a href="https://wa.me/8801308697630" target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp" className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-green-500 hover:bg-green-500/10 transition-colors">
                    <MessageCircle className="h-5 w-5" />
                  </a>
                  <a href="https://www.facebook.com/chitraboli1" target="_blank" rel="noopener noreferrer" aria-label="Visit our Facebook page" className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-blue-500 hover:bg-blue-500/10 transition-colors">
                    <Facebook className="h-5 w-5" />
                  </a>
                  <a href="https://www.instagram.com/chitraboli1/" target="_blank" rel="noopener noreferrer" aria-label="Visit our Instagram page" className="h-12 w-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-pink-500 hover:bg-pink-500/10 transition-colors">
                    <Instagram className="h-5 w-5" />
                  </a>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <div className="bg-card p-8 rounded-lg border border-border/50">
              <h2 className="font-display text-2xl font-semibold text-foreground mb-6">
                Send a Message
              </h2>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Honeypot field - hidden from users, bots will fill it */}
                <input 
                  type="text" 
                  name="website" 
                  className="hidden" 
                  tabIndex={-1} 
                  autoComplete="off" 
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Your Name
                    </label>
                    <Input 
                      value={formData.name} 
                      onChange={e => setFormData({...formData, name: e.target.value})} 
                      placeholder="Enter your name" 
                      maxLength={100}
                      required 
                      className="bg-background border-border/50 focus:border-primary" 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Email Address
                    </label>
                    <Input 
                      type="email" 
                      value={formData.email} 
                      onChange={e => setFormData({...formData, email: e.target.value})} 
                      placeholder="Enter your email" 
                      maxLength={254}
                      required 
                      className="bg-background border-border/50 focus:border-primary" 
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Phone Number (Optional)
                  </label>
                  <Input 
                    type="tel"
                    value={formData.phone} 
                    onChange={e => setFormData({...formData, phone: e.target.value})} 
                    placeholder="Enter your phone number" 
                    maxLength={20}
                    className="bg-background border-border/50 focus:border-primary" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Subject
                  </label>
                  <Input 
                    value={formData.subject} 
                    onChange={e => setFormData({...formData, subject: e.target.value})} 
                    placeholder="What is this about?" 
                    maxLength={200}
                    required 
                    className="bg-background border-border/50 focus:border-primary" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Message
                  </label>
                  <Textarea 
                    value={formData.message} 
                    onChange={e => setFormData({...formData, message: e.target.value})} 
                    placeholder="Tell us more..." 
                    maxLength={5000}
                    rows={5} 
                    required 
                    className="bg-background border-border/50 focus:border-primary resize-none" 
                  />
                </div>
                <Button 
                  variant="gold" 
                  size="lg" 
                  className="w-full" 
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Send Message
                    </>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Contact;
